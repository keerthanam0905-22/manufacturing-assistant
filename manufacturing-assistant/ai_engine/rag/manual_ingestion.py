
from pathlib import Path

from .document_processor import process_document
from .chunking import create_chunks
from .embeddings import generate_embedding
from .qdrant_store import create_collection, store_chunks


def process_manual(
    pdf_path: str,
    machine_id: str,
    manual_id: str
) -> dict:
    """
    Process a machine manual PDF and store its chunks
    and embeddings in Qdrant.
    """

    if not Path(pdf_path).is_file():
        raise FileNotFoundError(f"PDF not found: {pdf_path}")

    if not machine_id or not manual_id:
        raise ValueError("machine_id and manual_id are required.")

    print("Step 1: Processing PDF...")

    document = process_document(pdf_path)

    print("Step 2: Creating chunks...")

    chunks = create_chunks(
        sections=document["sections"],
        machine_id=machine_id,
        manual_id=manual_id
    )

    if not chunks:
        raise ValueError("No text chunks were extracted from the PDF.")

    print(f"Created {len(chunks)} chunks.")

    print("Step 3: Generating embeddings...")

    embeddings = []

    for index, chunk in enumerate(chunks, start=1):
        embedding = generate_embedding(chunk["content"])
        embeddings.append(embedding)
        print(f"Embedded chunk {index}/{len(chunks)}")

    print("Step 4: Creating Qdrant collection if needed...")

    create_collection()

    print("Step 5: Storing chunks in Qdrant...")

    store_chunks(chunks, embeddings)

    return {
        "success": True,
        "machine_id": machine_id,
        "manual_id": manual_id,
        "total_pages": document["total_pages"],
        "total_chunks": len(chunks),
        "total_embeddings": len(embeddings)
    }
