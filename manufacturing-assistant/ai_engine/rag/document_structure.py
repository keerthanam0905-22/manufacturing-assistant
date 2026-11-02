from dataclasses import dataclass, field
from typing import Optional


@dataclass
class DocumentSection:
    title: str
    level: int
    page_number: int
    content: str = ""
    section_number: Optional[str] = None
    children: list["DocumentSection"] = field(default_factory=list)