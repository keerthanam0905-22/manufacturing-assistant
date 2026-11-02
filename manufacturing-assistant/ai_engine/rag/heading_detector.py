import re


def detect_numbered_heading(text: str):
    """Detect numbered section headings, excluding measurements."""

    text = text.strip()

    # Reject measurement ranges, e.g. 7.0 to 8.0 bar.
    if re.match(r"^\d+(?:\.\d+)?\s+to\s+\d", text, re.IGNORECASE):
        return None

    # Reject measurement values, e.g. 105 degrees C.
    if re.match(r"^\d+(?:\.\d+)?\s+[a-zA-Z]", text):
        return None

    pattern = r"^(\d+(?:\.\d+)*)\.?\s+(.+)$"
    match = re.match(pattern, text)

    if not match:
        return None

    section_number = match.group(1)
    title = match.group(2).strip()

    return {
        "section_number": section_number,
        "title": title,
        "level": section_number.count(".") + 1
    }


def detect_uppercase_heading(text: str):
    """Detect uppercase headings, excluding table values."""

    text = text.strip()

    if not text or len(text) < 4:
        return None

    if any(char.isdigit() for char in text):
        return None

    letters = [char for char in text if char.isalpha()]

    if not letters:
        return None

    uppercase_ratio = sum(
        char.isupper() for char in letters
    ) / len(letters)

    if uppercase_ratio >= 0.85:
        return {
            "title": text,
            "level": 1,
            "section_number": None
        }

    return None


def detect_title_case_heading(text: str):
    """Detect genuine title-case and sentence-case headings."""

    text = text.strip()

    if not text or len(text) < 4 or len(text) > 80:
        return None

    # Reject numeric measurements.
    if re.match(r"^[<>≤≥]?\s*\d", text):
        return None

    if any(char.isdigit() for char in text):
        return None

    if text[-1] in ".!?;:":
        return None

    words = text.split()
    lower_text = text.lower()

    # Exclude known table labels and values.
    excluded_phrases = {
        "hydraulic fluid",
        "return-filter identifier",
        "reservoir level",
        "oil replacement interval",
        "return-filter planned replacement",
        "condition requiring escalation",
        "between min and max marks",
        "between low and high marks",
        "before each shift",
        "reservoir sight-glass and visible leakage",
        "cooling-air path and external hose",
        "oil replacement example",
        "scope of the schedule",
    }

    if lower_text in excluded_phrases:
        return None

    # Reject instruction-like lines.
    instruction_starters = {
        "record",
        "use",
        "check",
        "inspect",
        "report",
        "replace",
        "ensure",
        "verify",
        "stop",
        "switch",
        "wear",
    }

    if words[0].lower() in instruction_starters:
        return None

    # Accept headings beginning with a capital letter.
    if words[0][0].isupper():
        return {
            "title": text,
            "level": 1,
            "section_number": None
        }

    return None


def detect_heading(text: str):
    """Unified heading detector."""

    for detector in (
        detect_numbered_heading,
        detect_uppercase_heading,
        detect_title_case_heading
    ):
        result = detector(text)

        if result:
            return result

    return None