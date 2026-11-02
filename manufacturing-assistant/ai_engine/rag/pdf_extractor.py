import pymupdf
from pathlib import Path


def extract_pdf_text(pdf_path: str) -> list[dict]:
    """
    Extract PDF text page by page, preserving line formatting.

    Returns:
        A list containing page numbers, text, and line metadata.
    """

    pdf_path = Path(pdf_path)

    if not pdf_path.exists():
        raise FileNotFoundError(f"PDF not found: {pdf_path}")

    pages = []

    with pymupdf.open(pdf_path) as document:
        for page_number, page in enumerate(document, start=1):

            page_data = page.get_text("dict")
            lines = []
            page_text = []

            for block in page_data["blocks"]:
                if "lines" not in block:
                    continue

                for line in block["lines"]:
                    spans = line["spans"]

                    text = "".join(
                        span["text"] for span in spans
                    ).strip()

                    if not text:
                        continue

                    max_font_size = max(
                        span["size"] for span in spans
                    )

                    is_bold = any(
                        "bold" in span["font"].lower()
                        for span in spans
                    )

                    lines.append({
                        "text": text,
                        "font_size": max_font_size,
                        "is_bold": is_bold
                    })

                    page_text.append(text)

            pages.append({
                "page_number": page_number,
                "text": "\n".join(page_text),
                "lines": lines
            })

    return pages