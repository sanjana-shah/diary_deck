"""Import the existing demo catalogue through a local script, never an HTTP route.

Preview: backend/.venv/bin/python backend/import_catalogue.py
Apply:   backend/.venv/bin/python backend/import_catalogue.py --apply

Manufacturer evidence and verification limits are recorded in catalog.json.
Recommendation labels are editorial, and unknown measurements are not invented.
"""

import argparse
import json
from pathlib import Path

import psycopg
from psycopg import sql
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.database import get_connection


CATALOGUE_PATH = Path(__file__).resolve().parents[1] / "src" / "catalog.json"

# Source section ID -> searchable type, display name, drawing used by the UI.
SECTION_TYPES = {
    "monthly": ("monthly_calendar", "Monthly calendar", "monthly"),
    "weekly": ("weekly_schedule", "Weekly schedule", "weekly"),
    "daily": ("daily_page", "Daily page", "daily"),
    "notes": ("notes", "Notes", "notes"),
    "project": ("project_tracker", "Project tracker", "project"),
    "monthly_tracker": ("monthly_tracker", "Monthly tracker", None),
    "monthly_notes": ("monthly_notes", "Monthly planning notes", None),
    "yearly_calendar": ("yearly_calendar", "Yearly calendar", None),
    "yearly_index": ("yearly_index", "Yearly index", None),
    "yearly_overview": ("yearly_overview", "Yearly overview", None),
    "yearly_goals": ("yearly_goals", "Yearly goals", None),
    "vision_board": ("vision_board", "Blank vision-board spreads", None),
    "goal_planning": ("goal_planning", "Goal planning", None),
    "yearly_tracker": ("yearly_tracker", "Yearly tracker", None),
    "quarterly_planning": ("quarterly_planning", "Quarterly planning", None),
    "reference": ("reference", "Reference and bonus pages", None),
}

REQUIRED_COLUMNS = {
    "brands": {"country", "country_source_url"},
    "planners": {
        "catalogue_key", "edition_year", "paper", "layout_description", "summary",
        "caution", "notes_amount", "structure", "has_quotes", "grid_description",
        "origin_description", "variant_description", "product_url", "specification_url",
        "size_note", "weight_grams", "weight_approximate", "total_pages", "memo_page_count",
        "sheet_count", "language", "week_start", "start_month", "manufactured_in", "verification",
    },
    "planner_sections": {
        "preview_kind", "display_label", "source_url", "page_count", "grid_mm_x", "grid_mm_y",
    },
}


def missing_columns(cursor):
    cursor.execute("""
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public';
    """)
    present = {(row["table_name"], row["column_name"]) for row in cursor.fetchall()}
    return sorted(
        f"{table}.{column}"
        for table, columns in REQUIRED_COLUMNS.items()
        for column in columns if (table, column) not in present
    )


def planner_values(record):
    """Translate catalogue field names to database column names.

    Known thicknesses update the matching variant. Unknown thicknesses are omitted
    so a manually entered measurement is not erased.
    """
    values = {
        "catalogue_key": record["id"],
        "name": record["name"],
        "edition_year": int(record["edition"]),
        "width_mm": record["width"],
        "height_mm": record["height"],
        "paper": record["paper"],
        "layout_description": record["layout"],
        "summary": record["summary"],
        "caution": record["caution"],
        "notes_amount": record["recommendation"]["notesAmount"],
        "structure": record["recommendation"]["structure"],
        "has_quotes": record["quotes"],
        "grid_description": record["grid"],
        # Retire the ambiguous mixed brand/production description.
        "origin_description": None,
        "variant_description": record.get("variant"),
        "product_url": record["url"],
        "specification_url": record.get("specUrl"),
        "size_note": record["sizeNote"],
        "verification": Jsonb(record["verification"]),
    }
    optional_fields = {
        "thicknessMm": "thickness_mm",
        "weightGrams": "weight_grams",
        "weightApproximate": "weight_approximate",
        "pageCount": "total_pages",
        "memoPageCount": "memo_page_count",
        "sheetCount": "sheet_count",
        "language": "language",
        "weekStart": "week_start",
        "startMonth": "start_month",
        "manufacturedIn": "manufactured_in",
    }
    for source_field, column in optional_fields.items():
        if record.get(source_field) is not None:
            values[column] = record[source_field]
    return values


def read_catalogue(path=CATALOGUE_PATH):
    records = json.loads(path.read_text())
    if not isinstance(records, list) or not records:
        raise ValueError("The catalogue must be a nonempty array.")
    seen = set()
    for record in records:
        values = planner_values(record)
        key = values["catalogue_key"]
        if not isinstance(key, str) or not key.strip() or key in seen:
            raise ValueError(f"Blank or duplicate catalogue key: {key!r}")
        seen.add(key)
        for field in ("name", "brand", "size"):
            if not isinstance(record[field], str) or not record[field].strip():
                raise ValueError(f"{key}: {field} must be nonblank text.")
        if values["width_mm"] <= 0 or values["height_mm"] <= 0:
            raise ValueError(f"{key}: dimensions must be positive.")
        if not 1 <= values["edition_year"] <= 9999:
            raise ValueError(f"{key}: invalid edition year.")
        if values["notes_amount"] not in ("few", "some", "lots"):
            raise ValueError(f"{key}: invalid notes amount.")
        if values["structure"] not in ("minimal", "guided"):
            raise ValueError(f"{key}: invalid structure.")
        if values["has_quotes"] is not None and not isinstance(values["has_quotes"], bool):
            raise ValueError(f"{key}: quotes must be a boolean or null when unverified.")
        for field in ("thicknessMm", "weightGrams", "pageCount", "memoPageCount", "sheetCount"):
            if record.get(field) is not None and record[field] <= 0:
                raise ValueError(f"{key}: {field} must be positive when known.")
        if not record["verification"]["sources"]:
            raise ValueError(f"{key}: manufacturer evidence is required.")
        section_ids = [section["id"] for section in record["sections"]]
        if len(section_ids) != len(set(section_ids)):
            raise ValueError(f"{key}: duplicate sections.")
        for section_id in section_ids:
            if section_id not in SECTION_TYPES:
                raise ValueError(f"{key}: unsupported section {section_id!r}.")
        for section in record["sections"]:
            type_key, _, preview_kind = SECTION_TYPES[section["id"]]
            if section.get("typeKey") != type_key or section.get("previewKind") != preview_kind:
                raise ValueError(f"{key}: section type or preview mapping mismatch.")
            if not section.get("sourceUrl"):
                raise ValueError(f"{key}: section evidence is required.")
            grid = section.get("gridMm")
            if grid is not None and (grid["x"] <= 0 or grid["y"] <= 0):
                raise ValueError(f"{key}: grid dimensions must be positive.")
    return records


def make_plan(cursor, records):
    """Read only: match existing IDs before deciding what to insert or update."""
    cursor.execute("""
        SELECT p.id, p.catalogue_key, p.name, p.edition_year, b.name AS brand
        FROM planners AS p
        JOIN brands AS b ON b.id = p.brand_id;
    """)
    existing = cursor.fetchall()
    plan = []
    for record in records:
        matches = [p for p in existing if p["catalogue_key"] == record["id"]]
        if not matches:
            matches = [
                p for p in existing
                if p["catalogue_key"] is None
                and p["brand"] == record["brand"]
                and p["name"] == record["name"]
                and p["edition_year"] in (None, int(record["edition"]))
            ]
        if len(matches) > 1:
            raise ValueError(f"Ambiguous existing planner: {record['id']}. Resolve duplicates first.")
        match = matches[0] if matches else None
        if match and match["edition_year"] not in (None, int(record["edition"])):
            raise ValueError(f"{record['id']}: refusing to overwrite a different edition.")
        plan.append((record, match["id"] if match else None))
    return plan


def ensure_named(cursor, table, name):
    """Ensure a shared brand or size exists and return its database ID."""
    cursor.execute(
        sql.SQL("INSERT INTO {} (name) VALUES (%s) ON CONFLICT (name) DO NOTHING")
        .format(sql.Identifier(table)),
        (name,),
    )
    cursor.execute(
        sql.SQL("SELECT id FROM {} WHERE name = %s").format(sql.Identifier(table)),
        (name,),
    )
    return cursor.fetchone()["id"]


def apply_plan(cursor, plan):
    for record, existing_id in plan:
        values = planner_values(record)
        values["brand_id"] = ensure_named(cursor, "brands", record["brand"])
        values["size_id"] = ensure_named(cursor, "sizes", record["size"])
        if record.get("brandCountry") is not None:
            cursor.execute("""
                UPDATE brands SET country = %s, country_source_url = %s WHERE id = %s;
            """, (record["brandCountry"], record["brandCountrySource"], values["brand_id"]))

        if existing_id is None:
            cursor.execute(
                sql.SQL("INSERT INTO planners ({}) VALUES ({}) RETURNING id").format(
                    sql.SQL(", ").join(sql.Identifier(column) for column in values),
                    sql.SQL(", ").join(sql.Placeholder() for _ in values),
                ),
                tuple(values.values()),
            )
        else:
            cursor.execute(
                sql.SQL("UPDATE planners SET {} WHERE id = %s RETURNING id").format(
                    sql.SQL(", ").join(
                        sql.SQL("{} = %s").format(sql.Identifier(column))
                        for column in values
                    )
                ),
                (*values.values(), existing_id),
            )
        planner_id = cursor.fetchone()["id"]

        for position, section in enumerate(record["sections"], start=1):
            key, name, preview_kind = SECTION_TYPES[section["id"]]
            cursor.execute("""
                INSERT INTO section_types (key, name)
                VALUES (%s, %s)
                ON CONFLICT (key) DO NOTHING;
            """, (key, name))
            cursor.execute("SELECT id FROM section_types WHERE key = %s", (key,))
            section_type_id = cursor.fetchone()["id"]
            grid = section.get("gridMm") or {}
            cursor.execute("""
                INSERT INTO planner_sections (
                    planner_id, section_type_id, description, position, preview_kind,
                    display_label, source_url, page_count, grid_mm_x, grid_mm_y
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (planner_id, section_type_id)
                DO UPDATE SET
                    description = EXCLUDED.description,
                    position = EXCLUDED.position,
                    preview_kind = EXCLUDED.preview_kind,
                    display_label = EXCLUDED.display_label,
                    source_url = EXCLUDED.source_url,
                    page_count = EXCLUDED.page_count,
                    grid_mm_x = EXCLUDED.grid_mm_x,
                    grid_mm_y = EXCLUDED.grid_mm_y;
            """, (
                planner_id, section_type_id, section.get("description"), position, preview_kind,
                section["label"], section["sourceUrl"], section.get("pageCount"),
                grid.get("x"), grid.get("y"),
            ))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true", help="Write changes in one transaction.")
    mode.add_argument("--validate-only", action="store_true", help="Validate the source without connecting to Postgres.")
    args = parser.parse_args()

    try:
        records = read_catalogue()
        if args.validate_only:
            print(f"Validated {len(records)} planners and {sum(len(p['sections']) for p in records)} section associations. No database connection made.")
            return
        with get_connection() as connection:
            with connection.cursor(row_factory=dict_row) as cursor:
                # Preview has database-enforced read-only protection.
                if not args.apply:
                    cursor.execute("SET TRANSACTION READ ONLY")
                pending = missing_columns(cursor)
                if pending:
                    print("Schema additions needed:", ", ".join(pending))
                    print("Run each statement in backend/sql/002_verified_catalogue.sql separately.")
                    if args.apply:
                        raise ValueError("Schema additions are required before applying this import.")
                plan = make_plan(cursor, records)
                print(f"Source: {CATALOGUE_PATH.name} ({len(records)} planners)")
                print("Mode:", "APPLY" if args.apply else "READ-ONLY PREVIEW")
                for record, existing_id in plan:
                    action = f"UPDATE ID {existing_id}" if existing_id is not None else "INSERT"
                    print(f"  {action}: {record['id']} — {record['brand']} {record['name']}")
                print(f"Section associations to insert/update: {sum(len(p['sections']) for p in records)}")
                print("Verified thicknesses will update; unknown thicknesses and unrelated records are preserved.")
                if args.apply:
                    apply_plan(cursor, plan)
        # The connection context commits only after every operation succeeds.
        if args.apply:
            print("Import committed. Run the preview again to check that all planners match existing IDs.")
        else:
            print("No changes written. Add --apply when you are ready to import.")
    except (ValueError, KeyError, OSError) as error:
        parser.exit(1, f"Import stopped: {error}\n")
    except psycopg.Error as error:
        # Do not print connection strings or credentials in terminal output.
        parser.exit(1, f"Import failed ({type(error).__name__}); no changes committed. Check database connectivity and schema.\n")


if __name__ == "__main__":
    main()
