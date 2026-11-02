import sys
from pathlib import Path

# Add ai_engine to sys.path
BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR))

from rag.qdrant_store import get_qdrant_client, COLLECTION_NAME, search_chunks
from rag.embeddings import generate_embedding
from rag.answer_engine import answer_question
from rag.citation_validator import validate_citations
from rag.llm_generator import generate_answer


def run_rag_pipeline_tests():
    print("=" * 70)
    print("RUNNING MANUFACTURING ASSISTANT RAG PIPELINE & QDRANT VERIFICATION")
    print("=" * 70)

    # 1. Qdrant Collection Verification
    print("\n[Test 1] Verifying Qdrant collection 'machine_manuals'...")
    client = get_qdrant_client()
    col = client.get_collection(COLLECTION_NAME)
    print(f"  - Collection status: {col.status}")
    print(f"  - Points count: {col.points_count} (Mandatory requirement: 45)")
    print(f"  - Vector dimensions: {col.config.params.vectors.size} (Mandatory requirement: 768)")
    print(f"  - Distance metric: {col.config.params.vectors.distance}")
    assert col.points_count == 45, f"Expected 45 points, got {col.points_count}"
    assert col.config.params.vectors.size == 768, f"Expected 768 dims, got {col.config.params.vectors.size}"
    print("  --> PASS: Qdrant collection and vector dimensions verified.")

    # 2. Embedding Model Verification
    print("\n[Test 2] Verifying Ollama nomic-embed-text embedding generation...")
    test_emb = generate_embedding("Industrial machine inspection test")
    print(f"  - Embedding vector length: {len(test_emb)}")
    assert len(test_emb) == 768, f"Expected 768 length embedding, got {len(test_emb)}"
    print("  --> PASS: Ollama nomic-embed-text produces exact 768-dim embeddings.")

    # 3. Machine-Specific Retrieval & Isolation Verification (M-HP200)
    print("\n[Test 3] Verifying retrieval and machine isolation on M-HP200...")
    hp_chunks = search_chunks(
        query="What does E17 mean?",
        machine_id="M-HP200",
        limit=5
    )
    print(f"  - Retrieved {len(hp_chunks)} chunks for M-HP200")
    for c in hp_chunks:
        print(f"    * Chunk machine_id: {c.get('machine_id')}, manual: {c.get('manual_id')}, section: {c.get('section_path')[:40]}...")
        assert c.get("machine_id") == "M-HP200", f"Isolation breach! Found chunk for {c.get('machine_id')} in M-HP200 search"
    print("  --> PASS: M-HP200 machine isolation verified; zero cross-machine leakage.")

    # 4. Machine-Specific Retrieval & Isolation Verification (M-AC90)
    print("\n[Test 4] Verifying retrieval and machine isolation on M-AC90...")
    ac_chunks = search_chunks(
        query="How often should the AC-90 AF-10 filter indicator be checked, and when is the planned filter replacement due?",
        machine_id="M-AC90",
        limit=5
    )
    print(f"  - Retrieved {len(ac_chunks)} chunks for M-AC90")
    for c in ac_chunks:
        print(f"    * Chunk machine_id: {c.get('machine_id')}, manual: {c.get('manual_id')}, section: {c.get('section_path')[:40]}...")
        assert c.get("machine_id") == "M-AC90", f"Isolation breach! Found chunk for {c.get('machine_id')} in M-AC90 search"
    print("  --> PASS: M-AC90 machine isolation verified; zero cross-machine leakage.")

    # 5. Dual-Manual Complementary Retrieval on M-HP200
    print("\n[Test 5] Verifying multi-document complementary answer on M-HP200...")
    answer_hp = answer_question("What does E17 mean?", machine_id="M-HP200")
    print("  - Generated Answer Preview:")
    for line in answer_hp.splitlines()[:3]:
        print(f"    {line}")
    assert "[Sources:" in answer_hp, "Answer must contain source citations"
    print("  --> PASS: Complementary answer generated with verifiable citations.")

    # 6. Unanswerable Question Abstention
    print("\n[Test 6] Verifying safe abstention on unanswerable query...")
    abstention = answer_question("What is the warranty policy and replacement pricing?", machine_id="M-HP200")
    print(f"  - Abstention response: '{abstention}'")
    assert abstention == "INSUFFICIENT_INFORMATION", f"Expected INSUFFICIENT_INFORMATION, got {abstention}"
    print("  --> PASS: Safe abstention confirmed; no technical fabrication.")

    # 7. Citation Validation Logic
    print("\n[Test 7] Verifying citation validator security...")
    sample_chunks = [
        {"content": "Check lubricant level before shift.", "section_path": "Lubrication", "page_number": 2},
        {"content": "Operating pressure must remain between 7 and 8 bar.", "section_path": "Pressure", "page_number": 4}
    ]
    valid_ans = "Check lubricant level before shift. [Sources: 1]"
    invalid_ans = "Check lubricant level before shift. [Sources: 99]"

    res_valid = validate_citations(valid_ans, sample_chunks)
    assert res_valid["is_valid"] is True, "Valid citation was rejected!"

    res_invalid = validate_citations(invalid_ans, sample_chunks)
    assert res_invalid["is_valid"] is False, "Fabricated citation ID 99 was not rejected!"
    assert 99 in res_invalid["invalid_citations"]
    print("  --> PASS: Citation validator accurately accepts genuine citations and blocks fabricated citation IDs.")

    print("\n" + "=" * 70)
    print("ALL AI/RAG PIPELINE & QDRANT TESTS PASSED SUCCESSFULLY (7/7)")
    print("=" * 70)


if __name__ == "__main__":
    run_rag_pipeline_tests()
