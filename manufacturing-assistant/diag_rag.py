"""
Diagnostic script: Full RAG pipeline inspection.
Run from project root: .venv\Scripts\python.exe diag_rag.py
"""
import sys, os
sys.path.insert(0, 'backend')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()

print("=" * 60)
print("DIAGNOSTIC: Manufacturing Manual AI — RAG Pipeline")
print("=" * 60)

# ─── Step 1: Ollama direct call ───────────────────────────────
print("\n[Step 1] Ollama direct API call...")
import requests
try:
    r = requests.post(
        "http://localhost:11434/api/generate",
        json={"model": "gemma:2b", "prompt": "Reply with exactly: OLLAMA_OK", "stream": False},
        timeout=30
    )
    rdata = r.json()
    resp_text = rdata.get("response", "").strip()
    print("  Status:", r.status_code)
    print("  Response:", resp_text[:120])
    print("  Provider: Ollama | Model: gemma:2b")
except Exception as e:
    print("  ERROR calling Ollama:", repr(e))

# ─── Step 2: Embedding generation ────────────────────────────
print("\n[Step 2] Embedding generation...")
from ai_engine.rag.embeddings import generate_embedding
try:
    emb = generate_embedding("HP-200 alarm E17")
    print("  Embedding dimension:", len(emb))
    print("  First 5 values:", [round(v, 4) for v in emb[:5]])
except Exception as e:
    print("  ERROR:", repr(e))

# ─── Step 3: Qdrant retrieval ─────────────────────────────────
print("\n[Step 3] Qdrant chunk retrieval (machine=M-HP200)...")
from ai_engine.rag.qdrant_store import search_chunks
try:
    chunks = search_chunks(query="What is alarm E17?", machine_id="M-HP200", limit=5)
    print("  Chunks retrieved:", len(chunks))
    for i, c in enumerate(chunks[:3]):
        score = c.get("score", 0)
        section = c.get("section_path", "")[:50]
        content_preview = c.get("content", "")[:80].replace("\n", " ")
        print(f"  [{i+1}] score={score:.3f} | section={section}")
        print(f"       content preview: {content_preview}")
except Exception as e:
    print("  ERROR:", repr(e))
    chunks = []

# ─── Step 4: LLM generator direct test ───────────────────────
print("\n[Step 4] LLM generator direct test...")
from ai_engine.rag.llm_generator import generate_answer
try:
    test_prompt = "You are a technical assistant. Answer briefly: What is an E17 alarm? Say ONLY 1 sentence."
    print("  Prompt length:", len(test_prompt))
    llm_resp = generate_answer(test_prompt)
    print("  LLM response length:", len(llm_resp))
    print("  LLM response:", llm_resp[:200])
    print("  LLM call: SUCCESS")
except Exception as e:
    print("  LLM call: FAILED ->", repr(e))

# ─── Step 5: answer_engine current behavior ───────────────────
print("\n[Step 5] answer_engine.answer_question() current behavior...")
from ai_engine.rag.answer_engine import answer_question
try:
    result = answer_question("What is alarm E17?", "M-HP200")
    print("  Result:", repr(result[:300]) if result else "EMPTY/NONE")
    print("  Is INSUFFICIENT_INFORMATION:", result == "INSUFFICIENT_INFORMATION")
except Exception as e:
    print("  EXCEPTION:", repr(e))

# ─── Step 6: Citation validator ───────────────────────────────
print("\n[Step 6] Citation validator behavior...")
from ai_engine.rag.citation_validator import validate_citations
if chunks:
    # Test A: exact verbatim content (what current engine does)
    exact_stmt = chunks[0].get("content", "")[:80].strip()
    exact_answer = exact_stmt + " [Sources: 1]"
    val_exact = validate_citations(exact_answer, chunks)
    print("  Test A (verbatim chunk text) - is_valid:", val_exact["is_valid"])
    print("  unsupported_lines:", val_exact.get("unsupported_lines", []))

    # Test B: LLM-generated rephrased text (will fail validator)
    llm_stmt = "The E17 alarm indicates high hydraulic temperature in the system. [Sources: 1]"
    val_llm = validate_citations(llm_stmt, chunks)
    print("  Test B (LLM-generated text) - is_valid:", val_llm["is_valid"])
    print("  unsupported_lines:", val_llm.get("unsupported_lines", []))
else:
    print("  Skipped - no chunks available")

print("\n" + "=" * 60)
print("DIAGNOSIS COMPLETE")
print("=" * 60)
