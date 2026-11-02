def format_citations(answer: str, retrieved_chunks: list[dict]) -> str:
    """
    Attach trusted citations to answer lines.

    For now, each non-empty answer line receives citations
    from the retrieved chunks containing that exact text.
    """

    formatted_lines = []

    for line in answer.splitlines():
        line = line.strip()

        if not line:
            continue

        matching_citations = []

        for chunk in retrieved_chunks:
            content = chunk.get("content", "")

            if line in content:
                section = chunk.get("section_path")
                page = chunk.get("page_number")

                if section is not None and page is not None:
                    citation = (
                        f"[Source: {section}, Page: {page}]"
                    )

                    if citation not in matching_citations:
                        matching_citations.append(citation)

        if matching_citations:
            line = line + " " + " ".join(matching_citations)

        formatted_lines.append(line)

    return "\n".join(formatted_lines)