import re


def is_toc_page(page_text: str) -> bool:
    text = page_text.lower()

    toc_keywords = [
        "table of contents",
        "contents",
        "index of contents"
    ]

    for line in text.splitlines():
        if any(line.strip().startswith(keyword) for keyword in toc_keywords):
            return True

    toc_pattern = r"^\d+(?:\.\d+)*\s+.+?\.{2,}\s*\d+$"

    matching_lines = 0

    for line in page_text.splitlines():
        if re.match(toc_pattern, line.strip()):
            matching_lines += 1

    return matching_lines >= 3
