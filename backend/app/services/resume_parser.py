"""Validates resume files and extracts their text.

Checks: extension, magic bytes (not the client's MIME type), zip structure for DOCX,
zip-bomb size, PDF page count, and whether enough text was extracted.
"""
import io
import re
import zipfile
from pathlib import Path

from docx import Document
from pypdf import PdfReader

MAX_PDF_PAGES = 20
MAX_DOCX_UNCOMPRESSED_BYTES = 30 * 1024 * 1024
MIN_TEXT_CHARS = 80

SECTION_ALIASES = {
    "experience": ["experience", "work experience", "professional experience", "employment history", "employment"],
    "projects": ["projects", "project experience", "personal projects", "academic projects"],
    "education": ["education", "academic background"],
    "skills": ["skills", "technical skills", "core skills"],
    "summary": ["summary", "profile", "objective"],
    "certifications": ["certifications", "certificates"],
}
_HEADER_LOOKUP = {alias: section for section, aliases in SECTION_ALIASES.items() for alias in aliases}


class ResumeError(Exception):
    def __init__(self, message: str, status_code: int = 422):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def detect_extension(data: bytes, filename: str) -> str:
    extension = Path(filename or "").suffix.lower()
    if extension not in (".pdf", ".docx"):
        raise ResumeError("Upload a PDF or DOCX file.")

    if extension == ".pdf":
        if not data.startswith(b"%PDF-"):
            raise ResumeError("The file is not a valid PDF.")
        return extension

    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            names = set(archive.namelist())
            if "[Content_Types].xml" not in names or "word/document.xml" not in names:
                raise ResumeError("The file is not a valid DOCX document.")
            if sum(info.file_size for info in archive.infolist()) > MAX_DOCX_UNCOMPRESSED_BYTES:
                raise ResumeError("This DOCX file expands to an unusually large size.")
    except zipfile.BadZipFile as exc:
        raise ResumeError("The file is not a valid DOCX document.") from exc
    return extension


def extract_text(data: bytes, extension: str) -> str:
    try:
        if extension == ".pdf":
            reader = PdfReader(io.BytesIO(data))
            if len(reader.pages) > MAX_PDF_PAGES:
                raise ResumeError(f"Resumes can have at most {MAX_PDF_PAGES} pages.")
            text = "\n".join((page.extract_text() or "") for page in reader.pages)
        else:
            document = Document(io.BytesIO(data))
            parts = [paragraph.text for paragraph in document.paragraphs]
            for table in document.tables:
                for row in table.rows:
                    parts.extend(cell.text for cell in row.cells)
            text = "\n".join(parts)
    except ResumeError:
        raise
    except Exception as exc:  # parser libraries raise many types on corrupt files
        raise ResumeError("We could not read this file. Try exporting it again as a text-based PDF or DOCX.") from exc

    text = re.sub(r"[ \t]+", " ", text).strip()
    if len(text) < MIN_TEXT_CHARS:
        raise ResumeError(
            "We could not read enough text from this file. Scanned images are not supported yet; "
            "export a text-based PDF or DOCX."
        )
    return text


def split_sections(text: str) -> dict[str, str]:
    """Group lines under known section headers such as Experience, Projects, and Education."""
    sections: dict[str, list[str]] = {}
    current: str | None = None
    for raw_line in text.splitlines():
        line = raw_line.strip()
        header = line.rstrip(":").strip().lower()
        if header in _HEADER_LOOKUP:
            current = _HEADER_LOOKUP[header]
            sections.setdefault(current, [])
            continue
        if current and line:
            sections[current].append(line)
    return {name: "\n".join(lines) for name, lines in sections.items() if lines}
