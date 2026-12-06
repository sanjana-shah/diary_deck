from psycopg.rows import dict_row

from .database import get_connection


# Both endpoints return the same catalogue fields. Values remain data, not HTML.
PLANNER_SELECT = """
    SELECT
        p.id, p.catalogue_key, p.name, p.edition_year,
        p.brand_id, b.name AS brand, b.country AS brand_country,
        b.country_source_url AS brand_country_source_url,
        p.size_id, s.name AS size,
        p.width_mm, p.height_mm, p.thickness_mm,
        p.paper, p.layout_description, p.summary, p.caution,
        p.has_quotes, p.grid_description, p.variant_description,
        p.product_url, p.specification_url, p.size_note,
        p.weight_grams, p.weight_approximate, p.total_pages,
        p.memo_page_count, p.sheet_count, p.language,
        p.week_start, p.start_month, p.manufactured_in, p.verification,
        json_build_object(
            'notes_amount', p.notes_amount,
            'structure', p.structure,
            'basis', 'Paper Room editorial classifications; not manufacturer specifications.'
        ) AS recommendation
    FROM planners AS p
    JOIN brands AS b ON p.brand_id = b.id
    JOIN sizes AS s ON p.size_id = s.id
"""


def attach_sections(cursor, planners):
    """Fetch all matching sections in one query, avoiding one query per book."""
    if not planners:
        return
    by_id = {planner["id"]: planner for planner in planners}
    for planner in planners:
        planner["sections"] = []
    cursor.execute("""
        SELECT
            ps.planner_id, st.key,
            COALESCE(ps.display_label, st.name) AS name,
            ps.description, ps.position, ps.preview_kind,
            ps.source_url, ps.page_count, ps.grid_mm_x, ps.grid_mm_y
        FROM planner_sections AS ps
        JOIN section_types AS st ON st.id = ps.section_type_id
        WHERE ps.planner_id = ANY(%s)
        ORDER BY ps.planner_id, ps.position, ps.id;
    """, (list(by_id),))
    for section in cursor.fetchall():
        planner_id = section.pop("planner_id")
        by_id[planner_id]["sections"].append(section)


def list_planners(size_id: int | None = None):
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            query = PLANNER_SELECT
            parameters = []
            if size_id is not None:
                query += " WHERE p.size_id = %s"
                parameters.append(size_id)
            query += " ORDER BY p.id;"
            cursor.execute(query, parameters)
            planners = cursor.fetchall()
            attach_sections(cursor, planners)
            return planners


def list_sizes():
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute("SELECT id, name FROM sizes ORDER BY name")
            return cursor.fetchall()


def get_planner(planner_id: int):
    """Return one planner with its ordered sections, or None if it is missing."""
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(PLANNER_SELECT + " WHERE p.id = %s;", (planner_id,))
            planner = cursor.fetchone()
            if planner is None:
                return None
            attach_sections(cursor, [planner])
            return planner
