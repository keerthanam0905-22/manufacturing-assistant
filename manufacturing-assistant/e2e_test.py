"""
e2e_test.py -- End-to-end RAG + LLM test after fixes.
Run: .venv\Scripts\python.exe e2e_test.py
"""
import sys, os
sys.path.insert(0, 'backend')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()

print("=" * 65)
print("END-TO-END RAG+LLM TEST -- Post-Fix Validation")
print("=" * 65)

# --- Test 1: Ollama still reachable ---
print("\n[1] Ollama connectivity...")
import requests
r = requests.post(
    "http://localhost:11434/api/generate",
    json={"model": "gemma:2b", "prompt": "Say: OLLAMA_OK", "stream": False, "options": {"num_predict": 8}},
    timeout=30
)
resp = r.json().get("response", "").strip()
print(f"  Status: {r.status_code} | Response: {resp}")

# --- Test 2: Full answer_question with LLM ---
print("\n[2] Full RAG+LLM answer_question (E17 alarm query)...")
from ai_engine.rag.answer_engine import answer_question

answer = answer_question(
    question="What is alarm E17 on the HP-200 and what should I do?",
    machine_id="M-HP200"
)

print(f"\n  Is INSUFFICIENT: {answer == 'INSUFFICIENT_INFORMATION'}")
print(f"  Answer length  : {len(answer)} chars")
print()
print("  --- GENERATED ANSWER -------------------------------------------")
for line in answer.splitlines():
    print(f"  {line}")
print("  ----------------------------------------------------------------")

assert answer != "INSUFFICIENT_INFORMATION", "LLM returned INSUFFICIENT_INFORMATION -- fix failed!"
assert len(answer) > 30, "Answer too short -- LLM may have returned empty text"

# --- Test 3: HTTP API end-to-end ---
print("\n[3] HTTP API end-to-end via Django (POST /api/ai/query/)...")
import json, urllib.request, urllib.error

payload = json.dumps({
    "machine_id": "M-HP200",
    "question": "What is alarm E17 and how do I resolve it?"
}).encode()
req = urllib.request.Request(
    "http://localhost:8000/api/ai/query/",
    data=payload,
    headers={
        "Content-Type": "application/json",
        "Authorization": "Token 6e2571b57bb57498164fe20b62d7804d7a4f35cf"
    }
)
try:
    res = urllib.request.urlopen(req, timeout=150)
    data = json.loads(res.read().decode())
    print(f"  HTTP status    : 200 OK")
    print(f"  Response status: {data.get('status')}")
    print(f"  Title          : {data.get('title')}")
    print(f"  Confidence     : {data.get('confidence')}")
    print(f"  Source manual  : {data.get('source', {}).get('manual_name')}")
    answer_html = data.get("answer_html", "")
    print(f"  answer_html len: {len(answer_html)} chars")
    print()
    print("  --- ANSWER HTML PREVIEW ----------------------------------")
    import re as re2
    plain = re2.sub(r"<[^>]+>", " ", answer_html).strip()
    plain = re2.sub(r"\s+", " ", plain)
    print(f"  {plain[:500]}")
    print("  ----------------------------------------------------------")
    assert data.get("status") in ("success", "answered"), f"Unexpected status: {data.get('status')}"
except urllib.error.HTTPError as e:
    body = e.read().decode()
    print(f"  HTTP Error {e.code}: {body[:300]}")
    raise

print("\n" + "=" * 65)
print("ALL TESTS PASSED -- Ollama LLM integration is working correctly!")
print("=" * 65)
