"""
Parsiranje fajlova sa evidencionim listama studenata (.xlsx i .csv).

Ocekivani format fajla:
- Prvi redovi sadrze meta podatke o predmetu (naziv, sifra, studijski program, ...)
  u formatu "labela" u prvoj koloni i "vrijednost" u nekoj od narednih kolona.
- Nakon meta podataka dolazi header red tabele studenata (Ime, Prezime, Broj indeksa)
  a potom redovi sa podacima studenata.
"""
from __future__ import annotations

import csv
import io
import logging
import re
from dataclasses import dataclass

from openpyxl import load_workbook

from app.config import get_settings

logger = logging.getLogger(__name__)

SUPPORTED_EXTENSIONS = (".xlsx", ".csv")

# Zamjena bosanskih/srpskih dijakritickih znakova ASCII ekvivalentima.
_DIACRITICS_MAP = {
    "š": "s", "č": "c", "ć": "c", "đ": "d", "ž": "z",
    "Š": "s", "Č": "c", "Ć": "c", "Đ": "d", "Ž": "z",
}

# Transliteracija srpske cirilice u latinicu (Moodle izvjestaji iz UNIBL su na cirilici).
_CYRILLIC_TO_LATIN_MAP = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ђ": "đ", "е": "e", "ж": "ž",
    "з": "z", "и": "i", "ј": "j", "к": "k", "л": "l", "љ": "lj", "м": "m", "н": "n",
    "њ": "nj", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "ћ": "ć", "у": "u",
    "ф": "f", "х": "h", "ц": "c", "ч": "č", "џ": "dž", "ш": "š",
    "А": "A", "Б": "B", "В": "V", "Г": "G", "Д": "D", "Ђ": "Đ", "Е": "E", "Ж": "Ž",
    "З": "Z", "И": "I", "Ј": "J", "К": "K", "Л": "L", "Љ": "Lj", "М": "M", "Н": "N",
    "Њ": "Nj", "О": "O", "П": "P", "Р": "R", "С": "S", "Т": "T", "Ћ": "Ć", "У": "U",
    "Ф": "F", "Х": "H", "Ц": "C", "Ч": "Č", "Џ": "Dž", "Ш": "Š",
}

# Kljucne rijeci za prepoznavanje meta podataka u zaglavlju fajla (normalizovano, malim slovima).
_METADATA_KEYS: dict[str, tuple[str, ...]] = {
    "course_name": ("naziv predmeta", "naziv", "predmet"),
    "course_code": ("sifra predmeta", "sifra", "kod predmeta"),
    "study_program": ("studijski program", "program"),
    "study_type": ("tip studija", "vrsta studija"),
    "study_year": ("godina studija", "godina"),
    "semester": ("semestar",),
    "class_type": ("oblik nastave", "vid nastave", "tip nastave"),
    "group_name": ("grupa",),
}

# Kljucne rijeci za prepoznavanje header reda tabele studenata.
_STUDENT_HEADER_HINTS: dict[str, tuple[str, ...]] = {
    "first_name": ("ime",),
    "last_name": ("prezime",),
    "index_number": ("broj indeksa", "indeks"),
}

_ROMAN_NUMERALS = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8}


@dataclass
class CourseMetadata:
    name: str
    code: str
    study_program: str
    study_type: str
    study_year: int
    semester: int
    class_type: str
    group_name: str | None


@dataclass
class ParsedStudent:
    first_name: str
    last_name: str
    index_number: str
    email: str


@dataclass
class ParsedAttendanceList:
    metadata: CourseMetadata
    students: list[ParsedStudent]
    skipped_rows: int = 0


def _transliterate_cyrillic(text: str) -> str:
    return "".join(_CYRILLIC_TO_LATIN_MAP.get(ch, ch) for ch in text)


def _strip_diacritics(text: str) -> str:
    text = _transliterate_cyrillic(text)
    return "".join(_DIACRITICS_MAP.get(ch, ch) for ch in text)


def _normalize_label(text: str) -> str:
    text = _strip_diacritics(text or "").lower().strip()
    return text.rstrip(":").strip()


def _contains_keyword(label: str, keyword: str) -> bool:
    # Trazi kljucnu rijec kao cijelu rijec/frazu, ne kao bilo koju podstring -
    # npr. "ime" ne smije pogoditi "prezime" jer su to dvije razlicite kolone.
    return re.search(rf"\b{re.escape(keyword)}\b", label) is not None


def _label_matches_any(label: str, keywords: tuple[str, ...]) -> bool:
    return any(_contains_keyword(label, keyword) for keyword in keywords)


def _normalize_name_for_email(value: str) -> str:
    value = _strip_diacritics(value or "").lower().strip()
    return re.sub(r"[^a-z0-9]+", "", value)


def generate_student_email(first_name: str, last_name: str) -> str:
    """Generise email studenta po pravilu ime.prezime@<STUDENT_EMAIL_DOMAIN>."""
    domain = get_settings().student_email_domain
    local_part = f"{_normalize_name_for_email(first_name)}.{_normalize_name_for_email(last_name)}"
    return f"{local_part}@{domain}"


def _parse_int(value: str | None, default: int) -> int:
    if not value:
        return default
    value = value.strip()
    digits = re.search(r"\d+", value)
    if digits:
        return int(digits.group())
    return _ROMAN_NUMERALS.get(value.upper(), default)


def _normalize_class_type(value: str | None) -> str:
    if not value:
        return "LECTURE"
    normalized = _strip_diacritics(value).lower()
    if "predavanj" in normalized:
        return "LECTURE"
    # "lab" mora biti provjereno prije "vjezb" - "laboratorijske vjezbe" sadrzi oba
    # podstringa, a oznacava LAB_EXERCISES, ne AUDITORY_EXERCISES.
    if "lab" in normalized:
        return "LAB_EXERCISES"
    if "vjezb" in normalized:
        return "AUDITORY_EXERCISES"
    return value.strip()


def _looks_like_student_header(cells: list[str]) -> bool:
    # Dovoljno je da red sadrzi "Prezime" ili "Indeks" (cirilica ili latinica) da bismo
    # ga prepoznali kao header tabele studenata - ne zahtijevamo da sve tri kolone budu
    # prisutne ovdje, to se naknadno provjerava kroz required_columns u parse_attendance_list.
    normalized = [_normalize_label(c) for c in cells if c]
    if not normalized:
        return False
    has_last_name = any(_label_matches_any(c, _STUDENT_HEADER_HINTS["last_name"]) for c in normalized)
    has_index = any(_label_matches_any(c, _STUDENT_HEADER_HINTS["index_number"]) for c in normalized)
    return has_last_name or has_index


def _map_metadata_columns(header_cells: list[str]) -> dict[str, int]:
    normalized = [_normalize_label(c) for c in header_cells]
    column_map: dict[str, int] = {}
    for field_name, keywords in _METADATA_KEYS.items():
        for idx, cell in enumerate(normalized):
            if cell and _label_matches_any(cell, keywords):
                column_map[field_name] = idx
                break
    return column_map


# Minimalan broj prepoznatih kolona da bismo red smatrali "header" redom tabele
# metapodataka (a ne obicnim "labela: vrijednost" redom koji ima samo jedan par).
_MIN_METADATA_HEADER_MATCHES = 2


def _extract_metadata(rows: list[list[str]]) -> tuple[CourseMetadata, int]:
    """
    Cita redove zaglavlja dok ne naidje na header tabele studenata.
    Vraca meta podatke o predmetu i indeks reda (1-based) na kojem pocinju studenti.

    Podrzana su dva formata zaglavlja:
    1. "Labela: vrijednost" - po jedan par u redu (labela u prvoj koloni).
    2. Tabelarni format - jedan red sa nazivima kolona (npr. Predmet, Sifra, ...)
       i odmah naredni red sa vrijednostima na istim pozicijama kolona.
    """
    found: dict[str, str] = {}
    student_header_row_index = 0

    for row_index, row in enumerate(rows):
        cells = [str(c).strip() if c is not None else "" for c in row]
        if not any(cells):
            continue

        if _looks_like_student_header(cells):
            student_header_row_index = row_index + 1
            break

        header_column_map = _map_metadata_columns(cells)
        if len(header_column_map) >= _MIN_METADATA_HEADER_MATCHES and row_index + 1 < len(rows):
            value_cells = [str(c).strip() if c is not None else "" for c in rows[row_index + 1]]
            # Vrijednosti se uparuju sa labelama po redoslijedu kolona s lijeva na
            # desno, ne po identicnom indeksu kolone - spojene celije (merge) cesto
            # imaju drugaciju sirinu u redu sa labelama nego u redu sa vrijednostima,
            # pa se indeksi kolona mogu razlikovati i pored istog redosljeda podataka.
            ordered_fields = sorted(header_column_map.items(), key=lambda item: item[1])
            ordered_values = [v for v in value_cells if v]
            for (field_name, _col_idx), value in zip(ordered_fields, ordered_values):
                if field_name not in found:
                    found[field_name] = value
            continue

        label = _normalize_label(cells[0])
        value = next((c for c in cells[1:] if c), "")
        if not value:
            continue

        for field_name, keywords in _METADATA_KEYS.items():
            if field_name not in found and _label_matches_any(label, keywords):
                found[field_name] = value
                break

    metadata = CourseMetadata(
        name=found.get("course_name", "").strip() or "Nepoznat predmet",
        code=found.get("course_code", "").strip() or "NEPOZNATO",
        study_program=found.get("study_program", "").strip() or "Nepoznato",
        study_type=found.get("study_type", "").strip() or "Nepoznato",
        study_year=_parse_int(found.get("study_year"), default=1),
        semester=_parse_int(found.get("semester"), default=1),
        class_type=_normalize_class_type(found.get("class_type")),
        group_name=found.get("group_name", "").strip() or None,
    )
    return metadata, student_header_row_index


def _map_student_columns(header_cells: list[str]) -> dict[str, int]:
    normalized = [_normalize_label(c) for c in header_cells]
    column_map: dict[str, int] = {}
    for field_name, hints in _STUDENT_HEADER_HINTS.items():
        for idx, cell in enumerate(normalized):
            if cell and _label_matches_any(cell, hints):
                column_map[field_name] = idx
                break
    return column_map


def _extract_students(rows: list[list[str]], data_start_index: int, column_map: dict[str, int]) -> tuple[list[ParsedStudent], int]:
    students: list[ParsedStudent] = []
    seen_index_numbers: set[str] = set()
    skipped = 0

    for row in rows[data_start_index:]:
        cells = [str(c).strip() if c is not None else "" for c in row]
        if not any(cells):
            continue

        # Svaki red studenta se parsira nezavisno - ako jedan ne moze biti
        # parsiran (nedostaju podaci, los format), preskoci ga i nastavi dalje.
        try:
            first_name = cells[column_map["first_name"]].strip()
            last_name = cells[column_map["last_name"]].strip()
            index_number = cells[column_map["index_number"]].strip()
        except IndexError as exc:
            logger.warning("Preskacem red studenta - nedostaje kolona: %s", exc)
            skipped += 1
            continue

        if not first_name or not last_name or not index_number:
            skipped += 1
            continue

        if index_number in seen_index_numbers:
            skipped += 1
            continue

        try:
            email = generate_student_email(first_name, last_name)
        except Exception as exc:  # noqa: BLE001 - ne smijemo prekinuti citav upload zbog jednog studenta
            logger.warning("Preskacem studenta '%s %s' - greska pri generisanju emaila: %s", first_name, last_name, exc)
            skipped += 1
            continue

        students.append(
            ParsedStudent(
                first_name=first_name,
                last_name=last_name,
                index_number=index_number,
                email=email,
            )
        )
        seen_index_numbers.add(index_number)

    return students, skipped


def _read_xlsx_rows(file_bytes: bytes) -> list[list[str]]:
    # read_only=True koristi openpyxl-ov streaming reader koji se oslanja na
    # "dimension"/"span" hintove u XML-u fajla. Izvjestaji generisani van Excela
    # (npr. ETFBL-ov sistem) cesto te hintove ne postavljaju ispravno, pa se u
    # read_only modu citanje prekine nakon samo jednog reda. Obican (ne-read_only)
    # mod ucitava cijeli sheet u memoriju i ne zavisi od tih hintova.
    workbook = load_workbook(io.BytesIO(file_bytes), data_only=True)
    sheet = workbook.active
    rows = [["" if cell is None else str(cell).strip() for cell in row] for row in sheet.iter_rows(values_only=True)]
    workbook.close()
    return rows


def _read_csv_rows(file_bytes: bytes) -> list[list[str]]:
    text = file_bytes.decode("utf-8-sig")
    sample = text[:2048]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
        delimiter = dialect.delimiter
    except csv.Error:
        delimiter = ","

    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    return [[cell.strip() for cell in row] for row in reader]


def get_file_extension(filename: str) -> str:
    if "." not in filename:
        return ""
    return "." + filename.rsplit(".", 1)[-1].lower()


def parse_attendance_list(filename: str, file_bytes: bytes) -> ParsedAttendanceList:
    """Parsira .xlsx ili .csv fajl evidencione liste i vraca meta podatke + studente."""
    extension = get_file_extension(filename)

    if extension == ".xlsx":
        rows = _read_xlsx_rows(file_bytes)
    elif extension == ".csv":
        rows = _read_csv_rows(file_bytes)
    else:
        raise ValueError(f"Nepodrzana ekstenzija fajla: '{extension}'.")

    metadata, student_header_row_index = _extract_metadata(rows)

    if student_header_row_index == 0:
        raise ValueError(
            "Nije pronadjen header tabele studenata (kolone Ime, Prezime, Broj indeksa)."
        )

    header_cells = [str(c).strip() if c is not None else "" for c in rows[student_header_row_index - 1]]
    column_map = _map_student_columns(header_cells)

    required_columns = {"first_name", "last_name", "index_number"}
    if not required_columns.issubset(column_map.keys()):
        raise ValueError(
            "Header tabele studenata ne sadrzi sve potrebne kolone (Ime, Prezime, Broj indeksa)."
        )

    students, skipped_rows = _extract_students(rows, student_header_row_index, column_map)

    if not students:
        raise ValueError("Fajl ne sadrzi nijednog studenta koji se moze parsirati.")

    return ParsedAttendanceList(metadata=metadata, students=students, skipped_rows=skipped_rows)
