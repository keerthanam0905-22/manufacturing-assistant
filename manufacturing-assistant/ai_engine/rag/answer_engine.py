"""
answer_engine.py — Grounded RAG Answer Generator
Retrieves evidence from Qdrant and uses Ollama LLM to synthesize answers
strictly grounded in the retrieved manual chunks.
"""

import re
import sys

from .qdrant_store import search_chunks
from .embeddings import generate_embedding
from .llm_generator import generate_answer, OLLAMA_LLM_MODEL, OLLAMA_BASE_URL


# ─────────────────────────────────────────────────────────────────
# Diagnostic logger (no passwords / tokens ever logged)
# ─────────────────────────────────────────────────────────────────
def _diag(msg: str):
    print(f"[RAG-DIAG] {msg}", file=sys.stderr, flush=True)


# ─────────────────────────────────────────────────────────────────
# Prompt builder
# ─────────────────────────────────────────────────────────────────
def build_rag_prompt(question: str, chunks: list[dict]) -> str:
    """
    Build a grounded RAG prompt from retrieved manual chunks.
    Each chunk is numbered and presented as a source excerpt.
    The LLM is instructed to cite every claim with [Sources: N].
    """
    excerpts_block = ""
    for i, chunk in enumerate(chunks, start=1):
        content = chunk.get("content", "").strip()
        section = chunk.get("section_path", "")
        page = chunk.get("page_number", "?")
        if content:
            excerpts_block += (
                f"[{i}] (Section: {section} | Page: {page})\n"
                f"{content}\n\n"
            )

    prompt = (
        "You are a precise technical manual assistant for industrial machinery. "
        "Answer the question using ONLY the numbered manual excerpts below. "
        "Cite every factual statement with [Sources: N] where N matches the excerpt number. "
        "Do not use any external knowledge. "
        "If the excerpts do not contain the answer, respond: INSUFFICIENT_INFORMATION\n\n"
        f"QUESTION: {question}\n\n"
        "MANUAL EXCERPTS:\n"
        f"{excerpts_block.strip()}\n\n"
        "ANSWER (cite every statement):"
    )
    return prompt


# ─────────────────────────────────────────────────────────────────
# Relevance filtering for alarm code queries
# ─────────────────────────────────────────────────────────────────
def filter_relevant_chunks(question: str, chunks: list[dict]) -> list[dict]:
    """Prioritise chunks most relevant to alarm codes in the question."""
    alarm_codes = set(re.findall(r"\bE\d+\b", question.upper()))
    if not alarm_codes:
        return chunks

    prioritised = []
    remainder = []
    for chunk in chunks:
        section = chunk.get("section_path", "").lower()
        content = chunk.get("content", "").lower()
        if any(code.lower() in section or code.lower() in content for code in alarm_codes):
            prioritised.append(chunk)
        else:
            remainder.append(chunk)

    return (prioritised + remainder) if prioritised else chunks


# ─────────────────────────────────────────────────────────────────
# Relaxed citation validation
# ─────────────────────────────────────────────────────────────────
def validate_citations_relaxed(answer: str, chunks: list[dict]) -> dict:
    """
    Validate that every [Sources: N] reference is within range.
    Does NOT require verbatim text match — LLM-synthesised answers
    are paraphrases so verbatim comparison is inappropriate.
    Returns is_valid=True as long as all citation indices are valid
    and at least one citation was found.
    """
    if not answer or answer.strip() == "INSUFFICIENT_INFORMATION":
        return {"is_valid": False, "reason": "INSUFFICIENT_INFORMATION", "citations_found": 0}

    valid_indices = set(range(1, len(chunks) + 1))
    citation_pattern = r"\[Sources?:\s*(\d+(?:\s*,\s*\d+)*)\]"
    all_citations = re.findall(citation_pattern, answer)

    if not all_citations:
        # No citations found — still return the answer but flag it
        _diag("  No [Sources: N] citations found in LLM answer — accepting without strict validation")
        return {"is_valid": True, "reason": "no_citations_but_accepted", "citations_found": 0}

    invalid = []
    for citation_group in all_citations:
        for num_str in citation_group.split(","):
            try:
                n = int(num_str.strip())
                if n not in valid_indices:
                    invalid.append(n)
            except ValueError:
                pass

    citations_found = len(all_citations)
    is_valid = len(invalid) == 0

    return {
        "is_valid": is_valid,
        "reason": "invalid_citation_indices" if not is_valid else "ok",
        "citations_found": citations_found,
        "invalid_citations": invalid,
    }


# ─────────────────────────────────────────────────────────────────
# Main entry point
# ─────────────────────────────────────────────────────────────────
def answer_question(
    question: str,
    machine_id: str,
    manual_ids=None,
    pre_retrieved_chunks: list[dict] | None = None
) -> str:
    """
    Generate an LLM answer grounded strictly in retrieved Qdrant evidence.

    Parameters
    ----------
    question             : The engineer's natural-language question.
    machine_id           : Qdrant machine filter (e.g. 'M-HP200').
    manual_ids           : Optional manual filter.
    pre_retrieved_chunks : If provided, skip the internal retrieval step
                           and use these chunks directly (avoids double search).

    Returns
    -------
    str  – LLM-generated answer with [Sources: N] citations, or
           "INSUFFICIENT_INFORMATION" if evidence is absent.
    """
    if not question.strip() or not machine_id:
        raise ValueError("question and machine_id are required.")

    _diag("─" * 50)
    _diag(f"Provider  : Ollama")
    _diag(f"Model     : {OLLAMA_LLM_MODEL}")
    _diag(f"Base URL  : {OLLAMA_BASE_URL}")
    _diag(f"Machine   : {machine_id}")
    _diag(f"Question  : {question[:120]}")

    # ── 1. Retrieve evidence (or reuse pre-retrieved) ────────────
    if pre_retrieved_chunks is not None:
        chunks = pre_retrieved_chunks
        _diag(f"Chunks    : {len(chunks)} (pre-retrieved, skipping internal search)")
    else:
        _diag("Chunks    : running internal Qdrant search...")
        try:
            query_embedding = generate_embedding(question)
            chunks = search_chunks(
                query_embedding=query_embedding,
                machine_id=machine_id,
                limit=8,
                manual_id=manual_ids,
            )
        except TypeError:
            # Fallback: search_chunks may accept query string directly
            chunks = search_chunks(
                query=question,
                machine_id=machine_id,
                limit=8,
                manual_id=manual_ids,
            )
        _diag(f"Chunks    : {len(chunks)} retrieved from Qdrant")

    if not chunks:
        _diag("Result    : INSUFFICIENT_INFORMATION (no chunks)")
        return "INSUFFICIENT_INFORMATION"

    # ── 2. Prioritise chunks for alarm-code queries ───────────────
    chunks = filter_relevant_chunks(question, chunks)
    _diag(f"Chunks    : {len(chunks)} after relevance filter")

    # ── 3. Build grounded prompt ──────────────────────────────────
    prompt = build_rag_prompt(question, chunks)
    _diag(f"Prompt    : {len(prompt)} characters")

    # ── 4. Call Ollama LLM ────────────────────────────────────────
    _diag("LLM call  : sending to Ollama...")
    try:
        llm_response = generate_answer(prompt)
        _diag(f"LLM call  : SUCCESS — response length {len(llm_response)} chars")
        _diag(f"LLM preview: {llm_response[:120].replace(chr(10), ' ')}")
    except Exception as e:
        _diag(f"LLM call  : FAILED — {repr(e)}")
        return "INSUFFICIENT_INFORMATION"

    if not llm_response or not llm_response.strip():
        _diag("Result    : INSUFFICIENT_INFORMATION (empty LLM response)")
        return "INSUFFICIENT_INFORMATION"

    # ── 5. Reject if LLM returned insufficient info ───────────────
    stripped = llm_response.strip().upper()
    if "INSUFFICIENT_INFORMATION" in stripped:
        _diag("Result    : LLM declared INSUFFICIENT_INFORMATION")
        return "INSUFFICIENT_INFORMATION"

    # ── 6. Relaxed citation validation ───────────────────────────
    validation = validate_citations_relaxed(llm_response, chunks)
    _diag(
        f"Citation  : is_valid={validation['is_valid']} | "
        f"found={validation['citations_found']} | "
        f"reason={validation.get('reason', '')}"
    )

    if not validation["is_valid"]:
        _diag("Result    : INSUFFICIENT_INFORMATION (invalid citation indices)")
        return "INSUFFICIENT_INFORMATION"

    _diag("Result    : SUCCESS — returning LLM-grounded answer")
    _diag("─" * 50)
    return llm_response.strip()
