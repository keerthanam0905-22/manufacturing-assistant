
import re


def normalize_text(text: str) -> str:
    """Normalize text for conservative source comparison."""
    text = text.lower().strip()
    return " ".join(text.split()).rstrip(".,;:")


def validate_citations(answer: str, retrieved_chunks: list[dict]) -> dict:
    """
    Validate citation numbers, uncited lines, and exact text support.
    """

    if answer.strip() == "INSUFFICIENT_INFORMATION":
        return {
            "is_valid": True,
            "citations_found": 0,
            "invalid_citations": [],
            "uncited_lines": [],
            "unsupported_lines": []
        }

    valid_source_numbers = set(range(1, len(retrieved_chunks) + 1))

    citation_pattern = r"\[Sources:\s*(\d+(?:\s*,\s*\d+)*)\]"

    citations = re.findall(citation_pattern, answer)
    invalid_citations = []

    for citation in citations:
        for number in citation.split(","):
            source_number = int(number.strip())
            if source_number not in valid_source_numbers:
                invalid_citations.append(source_number)

    uncited_lines = []
    unsupported_lines = []

    for line in answer.splitlines():
        line = line.strip()

        if not line or line.startswith("#"):
            continue

        match = re.search(citation_pattern + r"\s*$", line)

        if not match:
            uncited_lines.append(line)
            continue

        statement = re.sub(
            citation_pattern + r"\s*$",
            "",
            line
        ).strip()

        statement_normalized = normalize_text(statement)

        source_numbers = [
            int(number.strip())
            for number in match.group(1).split(",")
        ]

        supported = False

        for source_number in source_numbers:
            if source_number not in valid_source_numbers:
                continue

            source_content = retrieved_chunks[
                source_number - 1
            ].get("content", "")

            source_normalized = normalize_text(source_content)

            if (
                statement_normalized
                and statement_normalized in source_normalized
            ):
                supported = True
                break

        if not supported:
            unsupported_lines.append(line)

    return {
        "is_valid": (
            len(citations) > 0
            and len(invalid_citations) == 0
            and len(uncited_lines) == 0
            and len(unsupported_lines) == 0
        ),
        "citations_found": len(citations),
        "invalid_citations": invalid_citations,
        "uncited_lines": uncited_lines,
        "unsupported_lines": unsupported_lines
    }
