-- Run these THREE statements separately if your editor uses prepared statements.
-- This file is additive and can be rerun. It does not import or delete records.

-- 1. Brand location is separate from where a specific planner is manufactured.
ALTER TABLE brands
    ADD COLUMN IF NOT EXISTS country TEXT,
    ADD COLUMN IF NOT EXISTS country_source_url TEXT;

-- 2. Measurements describe the exact variant identified in variant_description.
-- notes_amount and structure remain editorial recommendation classifications.
-- verification stores source URLs, check date, scope and explicitly unknown fields.
ALTER TABLE planners
    ADD COLUMN IF NOT EXISTS weight_grams NUMERIC(7, 2)
        CHECK (weight_grams > 0),
    ADD COLUMN IF NOT EXISTS weight_approximate BOOLEAN,
    ADD COLUMN IF NOT EXISTS total_pages INTEGER
        CHECK (total_pages > 0),
    ADD COLUMN IF NOT EXISTS memo_page_count INTEGER
        CHECK (memo_page_count >= 0),
    ADD COLUMN IF NOT EXISTS sheet_count INTEGER
        CHECK (sheet_count > 0),
    ADD COLUMN IF NOT EXISTS language TEXT,
    ADD COLUMN IF NOT EXISTS week_start TEXT
        CHECK (week_start IN ('Monday', 'Sunday')),
    ADD COLUMN IF NOT EXISTS start_month SMALLINT
        CHECK (start_month BETWEEN 1 AND 12),
    ADD COLUMN IF NOT EXISTS manufactured_in TEXT,
    ADD COLUMN IF NOT EXISTS verification JSONB;

-- 3. A section can be searchable even when no accurate page drawing is available.
-- page_count is nullable; overlapping feature groups must not be summed as a total.
ALTER TABLE planner_sections
    ADD COLUMN IF NOT EXISTS display_label TEXT,
    ADD COLUMN IF NOT EXISTS source_url TEXT,
    ADD COLUMN IF NOT EXISTS page_count INTEGER
        CHECK (page_count >= 0),
    ADD COLUMN IF NOT EXISTS grid_mm_x NUMERIC(6, 3)
        CHECK (grid_mm_x > 0),
    ADD COLUMN IF NOT EXISTS grid_mm_y NUMERIC(6, 3)
        CHECK (grid_mm_y > 0);
