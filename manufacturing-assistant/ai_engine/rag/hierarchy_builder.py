from .document_structure import DocumentSection
from .toc_page_detector import is_toc_page


def build_document_hierarchy(pages: list[dict]):
    """Build hierarchy using page-specific PDF formatting."""

    root_sections = []
    stack = []

    for page in pages:
        page_number = page["page_number"]
        page_text = page["text"]

        if is_toc_page(page_text):
            continue

        lines = page["lines"]

        # Check whether this page has major headings.
        has_major_heading = any(
            line["is_bold"] and line["font_size"] >= 17
            for line in lines
        )

        # Reset hierarchy at the beginning of each page.
        stack = []

        for line_data in lines:
            line = line_data["text"].strip()
            font_size = line_data["font_size"]
            is_bold = line_data["is_bold"]

            if not line or font_size >= 20:
                continue

            level = None

            if is_bold and font_size >= 17:
                level = 1

            elif is_bold and font_size >= 12:
                level = 2 if has_major_heading else 1

            if level is not None:
                section = DocumentSection(
                    title=line,
                    level=level,
                    page_number=page_number,
                    section_number=None
                )

                while stack and stack[-1].level >= level:
                    stack.pop()

                if level == 1:
                    root_sections.append(section)

                elif stack:
                    stack[-1].children.append(section)

                else:
                    section.level = 1
                    root_sections.append(section)

                stack.append(section)

            elif stack:
                if stack[-1].content:
                    stack[-1].content += "\n"

                stack[-1].content += line

    return root_sections