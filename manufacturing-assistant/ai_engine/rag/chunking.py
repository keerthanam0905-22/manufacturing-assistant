
from .document_structure import DocumentSection
import hashlib


def generate_chunk_id(manual_id, section_number, section_path):
    """
    Generate a consistent ID for each manual section.
    The same manual section will always get the same ID.
    """

    unique_value = (
        f"{manual_id}|{section_number}|{section_path}"
    )

    return hashlib.md5(
        unique_value.encode("utf-8")
    ).hexdigest()


def process_section(
    section,
    chunks,
    machine_id,
    manual_id,
    parent_path=""
):
    """
    Convert a document section and its children into chunks.
    """

    if parent_path:
        section_path = f"{parent_path} > {section.title}"
    else:
        section_path = section.title

    chunk_id = generate_chunk_id(
        manual_id,
        section.section_number,
        section_path
    )

    chunk = {
        "chunk_id": chunk_id,
        "machine_id": machine_id,
        "manual_id": manual_id,
        "section_number": section.section_number,
        "title": section.title,
        "level": section.level,
        "parent_path": parent_path or None,
        "section_path": section_path,
        "page_number": section.page_number,
        "content": section.content
    }

    if section.content.strip():
        chunks.append(chunk)

    for child in section.children:
        process_section(
            child,
            chunks,
            machine_id,
            manual_id,
            section_path
        )


def create_chunks(sections, machine_id, manual_id):
    """
    Create structure-aware chunks from document sections.
    """

    chunks = []

    for section in sections:
        process_section(
            section,
            chunks,
            machine_id,
            manual_id
        )

    return chunks
