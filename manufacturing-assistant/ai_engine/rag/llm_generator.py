"""
llm_generator.py — Ollama LLM interface for Manufacturing Manual AI Assistant.
Sends grounded RAG prompts to local Ollama and returns the generated text.
"""

import sys
import requests

OLLAMA_BASE_URL = "http://localhost:11434"
OLLAMA_LLM_MODEL = "gemma:2b"
OLLAMA_TIMEOUT = 120  # seconds — generous for first cold-start token


def _diag(msg: str):
    """Diagnostic logger — never logs passwords or tokens."""
    print(f"[LLM-DIAG] {msg}", file=sys.stderr, flush=True)


def generate_answer(prompt: str) -> str:
    """
    Send a prompt to local Ollama and return the generated response text.

    Parameters
    ----------
    prompt : Full RAG prompt including retrieved context and question.

    Returns
    -------
    str — Raw LLM response text (stripped).

    Raises
    ------
    requests.HTTPError  if Ollama returns a non-2xx status.
    requests.Timeout    if Ollama takes longer than OLLAMA_TIMEOUT seconds.
    """
    _diag(f"Provider   : Ollama")
    _diag(f"Model      : {OLLAMA_LLM_MODEL}")
    _diag(f"Base URL   : {OLLAMA_BASE_URL}")
    _diag(f"Prompt len : {len(prompt)} chars")

    url = f"{OLLAMA_BASE_URL}/api/generate"

    payload = {
        "model": OLLAMA_LLM_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": 0.1,      # Low temperature → more faithful/deterministic
            "num_predict": 512,      # Max tokens to generate
            "top_k": 10,
            "top_p": 0.9,
        }
    }

    _diag("Sending POST to Ollama /api/generate ...")
    try:
        response = requests.post(url, json=payload, timeout=OLLAMA_TIMEOUT)
        _diag(f"HTTP status: {response.status_code}")
        response.raise_for_status()
    except requests.Timeout:
        _diag(f"ERROR: Ollama request timed out after {OLLAMA_TIMEOUT}s")
        raise
    except requests.HTTPError as e:
        _diag(f"ERROR: Ollama HTTP error — {e}")
        raise
    except requests.ConnectionError as e:
        _diag(f"ERROR: Cannot connect to Ollama at {OLLAMA_BASE_URL} — {e}")
        raise

    try:
        result = response.json()
    except Exception as e:
        _diag(f"ERROR: Failed to parse Ollama JSON response — {e}")
        raise ValueError(f"Invalid JSON from Ollama: {e}") from e

    raw_text = result.get("response", "")
    if not raw_text:
        _diag("WARNING: Ollama returned an empty 'response' field")
        _diag(f"Full Ollama result keys: {list(result.keys())}")

    stripped = raw_text.strip()
    _diag(f"Response len: {len(stripped)} chars")
    _diag(f"Preview: {stripped[:120].replace(chr(10), ' ')}")

    return stripped
