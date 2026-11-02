from .pdf_extractor import extract_pdf_text
from .hierarchy_builder import build_document_hierarchy
from .toc_extractor import extract_toc_entries


def process_document(pdf_path: str):
    """
    Extract PDF text, detect its Table of Contents,
    and build its document hierarchy.
    """

    # Step 1: Extract text page by page
    pages = extract_pdf_text(pdf_path)

    # Step 2: Extract Table of Contents
    toc_entries = extract_toc_entries(pages)

    # Step 3: Build document hierarchy
    sections = build_document_hierarchy(pages)

    # Step 4: Return structured document
    return {
        "total_pages": len(pages),
        "toc": toc_entries,
        "sections": sections
    }