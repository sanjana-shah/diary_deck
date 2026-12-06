"""Read the planner catalogue directly from PostgreSQL, without an API."""

import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv


def main():
    # Resolve configuration relative to this file, not the terminal directory.
    load_dotenv(Path(__file__).resolve().parent / ".env")
    database_url = os.getenv("DATABASE_URL")

    if not database_url:
        raise SystemExit("Add your Neon connection URI to DATABASE_URL in backend/.env.")

    # Context managers close the connection and cursor when these blocks finish.
    with psycopg.connect(database_url, connect_timeout=15) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT current_database();")
            database_name = cursor.fetchone()[0]
            print(f"Connected to database: {database_name}")

            cursor.execute("""
                SELECT
                    p.name,
                    b.name AS brand,
                    s.name AS size,
                    p.width_mm,
                    p.height_mm,
                    p.thickness_mm
                FROM planners AS p
                JOIN brands AS b ON p.brand_id = b.id
                JOIN sizes AS s ON p.size_id = s.id
                ORDER BY p.id;
            """)
            planners = cursor.fetchall()
            print(f"\nFound {len(planners)} planners:\n")

            for name, brand, size, width, height, thickness in planners:
                thickness_label = (
                    f"{thickness} mm" if thickness is not None else "unknown"
                )
                print(
                    f"{name} | {brand} | {size} | "
                    f"{width} × {height} mm | Thickness: {thickness_label}"
                )


if __name__ == "__main__":
    main()
