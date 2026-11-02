import re


def extract_toc_entries(pages: list[dict]) -> list[dict]:
    """
    Extract likely Table of Contents entries from PDF pages.
    """

    toc_entries = []

    pattern = (
        r"^(\d+(?:\.\d+)*)\s+"
        r"(.+?)"
        r"\s*\.{2,}\s*"
        r"(\d+)$"
    )

    for page in pages:
        lines = page["text"].splitlines()

        for line in lines:
            line = line.strip()

            match = re.match(pattern, line)

            if match:
                toc_entries.append({
                    "section_number": match.group(1),
                    "title": match.group(2).strip(),
                    "page_number": int(match.group(3))
                })

    return toc_entries