
import pymupdf
from pathlib import Path

from rag.document_processor import process_document
from rag.chunking import create_chunks
from rag.embeddings import generate_ollama_embedding
from rag.embeddings import generate_embedding
from rag.qdrant_store import recreate_collection, store_chunks, search_chunks
from rag.llm_generator import generate_answer
from rag.prompt_builder import build_rag_prompt
from rag.citation_validator import validate_citations
from rag.citation_formatter import format_citations

# Step 1: Create a sample PDF
output_path = Path("ai_engine/test_data/sample_manual.pdf")

doc = pymupdf.open()


# Page 1: Table of Contents
page1 = doc.new_page()
page1.insert_text(
    (72, 72),
    """TABLE OF CONTENTS

1 Introduction .......... 3
2 Safety Instructions ... 4
3 Machine Operation ..... 5
3.1 Starting Machine .... 5
4 Maintenance ........... 6"""
)


# Page 2: Document title and machine details
page2 = doc.new_page()
page2.insert_text(
    (72, 72),
    """SAMPLE MACHINE MANUAL

Machine Name: Industrial Pump X100
Maximum Pressure: 10 bar
Operating Temperature: 80 degrees Celsius"""
)


# Page 3: Safety instructions
page3 = doc.new_page()
page3.insert_text(
    (72, 72),
    """2 Safety Instructions

Switch off power before maintenance.
Wear protective gloves.
Never operate above maximum pressure."""
)


# Page 4: Machine operation
page4 = doc.new_page()
page4.insert_text(
    (72, 72),
    """3 Machine Operation

3.1 Starting Machine

Check the power supply before starting."""
)


# Page 5: Maintenance
page5 = doc.new_page()
page5.insert_text(
    (72, 72),
    """4 Maintenance

Inspect the pump regularly."""
)


# Step 2: Save and close the PDF
doc.save(output_path)
doc.close()

print("Sample PDF created:", output_path)


# Step 3: Process the PDF
result = process_document(str(output_path))


# Step 4: Display extracted information
print("\nTotal pages:", result["total_pages"])

print("\nTable of Contents:")

for entry in result["toc"]:
    print(entry)


print("\nDocument hierarchy:")


def display_sections(sections, indent=0):
    for section in sections:
        prefix = " " * indent

        print(
            prefix
            + f"{section.section_number or ''} "
            + f"{section.title} (Page {section.page_number})"
        )

        if section.content:
            for line in section.content.splitlines():
                print(" " * (indent + 2) + line)

        display_sections(section.children, indent + 4)


display_sections(result["sections"])


# Step 5: Create structured chunks
# Verify that chunk IDs remain consistent across runs
chunks = create_chunks(
    result["sections"],
    machine_id="test_machine_001",
    manual_id="test_manual_001"
)
chunks_again = create_chunks(
    result["sections"],
    machine_id="test_machine_001",
    manual_id="test_manual_001"
)

first_ids = [chunk["chunk_id"] for chunk in chunks]
second_ids = [chunk["chunk_id"] for chunk in chunks_again]

print("\nTesting deterministic chunk IDs...")
print("IDs remain consistent:", first_ids == second_ids)
print("\nStructured chunks:")

for chunk in chunks:
    print(chunk)
    print("\nChecking IDs in all chunks:")

for chunk in chunks:
    print(
        chunk["title"],
        chunk["machine_id"],
        chunk["manual_id"]
    )


# Step 6: Display total number of chunks
print("\nTotal chunks created:", len(chunks))
print("\nTesting Ollama embeddings...")

test_embedding = generate_ollama_embedding(
    "Industrial pump maintenance instructions"
)

print("Embedding generated successfully!")
print("Vector dimensions:", len(test_embedding))
print("First 5 values:", test_embedding[:5])
print("\nTesting provider-based embeddings...")

embedding = generate_embedding(
    "Check the industrial pump pressure before operation."
)

print("Provider-based embedding generated!")
print("Vector dimensions:", len(embedding))
print("\nCreating Qdrant collection...")

recreate_collection()
print("\nGenerating embeddings for document chunks...")

chunk_embeddings = []

for chunk in chunks:
    embedding = generate_embedding(chunk["content"])
    chunk_embeddings.append(embedding)

print("Generated embeddings:", len(chunk_embeddings))
print("\nStoring document chunks in Qdrant...")

store_chunks(chunks, chunk_embeddings)
print("\nTesting Qdrant retrieval...")

rag_question = "What is the recommended oil viscosity for this pump?"
query_embedding = generate_embedding(rag_question)

retrieved_chunks = search_chunks(
    query_embedding,
    machine_id="test_machine_001",
    limit=3
)

print("\nRetrieved chunks:")
for chunk in retrieved_chunks:
    print("\nSection:", chunk["section_path"])
    print("Page:", chunk["page_number"])
    print("Score:", chunk["score"])
    print("Content:", chunk["content"])
print("\nTesting Ollama LLM...")

test_prompt = """
You are an assistant for industrial machine manuals.

Explain why machine maintenance safety instructions are important.
Keep your answer short.
"""

answer = generate_answer(test_prompt)

print("\nGemma Answer:")
print(answer)
print("\nTesting RAG prompt generation...")

rag_question = "What is the recommended oil viscosity for this pump?"

rag_prompt = build_rag_prompt(
    question=rag_question,
    retrieved_chunks=retrieved_chunks
)

print("\nGenerated RAG Prompt:")
print(rag_prompt)
print("\nGenerating RAG-based answer...")


# Generate raw answer from Gemma
raw_answer = generate_answer(rag_prompt)

print("\nRaw Gemma Answer:")
print(raw_answer)

# Normalize answers when the model indicates
# that the manual does not contain the information.
insufficient_phrases = [
    "does not specify",
    "does not contain",
    "cannot answer",
    "not provided in the context",
    "not mentioned in the manual"
]

if any(
    phrase in raw_answer.lower()
    for phrase in insufficient_phrases
):
    raw_answer = "INSUFFICIENT_INFORMATION"

formatted_answer = format_citations(
    raw_answer,
    retrieved_chunks
)

print("\nFormatted RAG Answer:")
print(formatted_answer)


# Validate the formatted answer
print("\nTesting citation validation...")

citation_result = validate_citations(
    answer=formatted_answer,
    retrieved_chunks=retrieved_chunks
)

print("\nCitation Validation Result:")
print(citation_result)



