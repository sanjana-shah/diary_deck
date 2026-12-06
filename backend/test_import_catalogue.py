"""Test import matching and validation without connecting to a database."""

import copy
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock

from import_catalogue import make_plan, planner_values, read_catalogue


class CatalogueImportTests(unittest.TestCase):
    def setUp(self):
        self.records = read_catalogue()
        self.weeks = self.records[0]

    def plan_for(self, existing):
        cursor = Mock()
        cursor.fetchall.return_value = existing
        return make_plan(cursor, [self.weeks])

    def validate_modified_record(self, change):
        record = copy.deepcopy(self.weeks)
        change(record)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "catalog.json"
            path.write_text(json.dumps([record]))
            return read_catalogue(path)

    def test_verified_thickness_and_separate_project_tracker(self):
        self.assertEqual(planner_values(self.weeks)["thickness_mm"], 10)
        self.assertEqual(len(self.records), 8)
        from import_catalogue import SECTION_TYPES
        self.assertEqual(SECTION_TYPES["project"][0], "project_tracker")

    def test_unknown_thickness_does_not_erase_existing_measurement(self):
        record = copy.deepcopy(self.weeks)
        record["thicknessMm"] = None
        self.assertNotIn("thickness_mm", planner_values(record))

    def test_monthly_tracker_is_searchable_without_a_fake_preview(self):
        aura = next(p for p in self.records if p["id"] == "aura")
        tracker = next(s for s in aura["sections"] if s["id"] == "monthly_tracker")
        self.assertEqual(tracker["typeKey"], "monthly_tracker")
        self.assertIsNone(tracker["previewKind"])
        self.assertIn("auraestelle.com", tracker["sourceUrl"])

    def test_grid_ruling_is_section_specific(self):
        monthly = next(s for s in self.weeks["sections"] if s["id"] == "monthly")
        notes = next(s for s in self.weeks["sections"] if s["id"] == "notes")
        self.assertEqual(monthly["gridMm"], {"x": 3.4, "y": 3.4})
        self.assertEqual(notes["gridMm"], {"x": 3.55, "y": 3.55})

    def test_recommendations_and_origins_are_not_mixed_with_product_facts(self):
        for record in self.records:
            self.assertNotIn("origin", record)
            self.assertNotIn("notes", record)
            self.assertNotIn("structure", record)
            self.assertIn("basis", record["recommendation"])
        aura = next(p for p in self.records if p["id"] == "aura")
        self.assertEqual(aura["brandCountry"], "Canada")
        self.assertEqual(aura["manufacturedIn"], "Japan")

    def test_unverified_quotes_are_not_recorded_as_confirmed_absence(self):
        for record in self.records:
            if record["brand"] != "Hobonichi":
                self.assertIsNone(record["quotes"])
                self.assertIsNone(planner_values(record)["has_quotes"])

    def test_zero_thickness_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "thicknessMm"):
            self.validate_modified_record(lambda record: record.update(thicknessMm=0))

    def test_matches_key_even_if_display_name_changed(self):
        plan = self.plan_for([{
            "id": 42, "catalogue_key": "weeks", "name": "Edited name",
            "brand": "Hobonichi", "edition_year": 2027,
        }])
        self.assertEqual(plan[0][1], 42)

    def test_adopts_existing_unkeyed_planner(self):
        plan = self.plan_for([{
            "id": 17, "catalogue_key": None, "name": "Techo Weeks",
            "brand": "Hobonichi", "edition_year": None,
        }])
        self.assertEqual(plan[0][1], 17)

    def test_new_planner_is_inserted(self):
        self.assertIsNone(self.plan_for([])[0][1])

    def test_rejects_ambiguous_unkeyed_matches(self):
        existing = {
            "catalogue_key": None, "name": "Techo Weeks",
            "brand": "Hobonichi", "edition_year": None,
        }
        with self.assertRaisesRegex(ValueError, "Ambiguous"):
            self.plan_for([dict(existing, id=1), dict(existing, id=2)])

    def test_rejects_overwriting_another_edition(self):
        with self.assertRaisesRegex(ValueError, "different edition"):
            self.plan_for([{
                "id": 1, "catalogue_key": "weeks", "name": "Techo Weeks",
                "brand": "Hobonichi", "edition_year": 2026,
            }])

    def test_rejects_invalid_dimensions(self):
        with self.assertRaisesRegex(ValueError, "positive"):
            self.validate_modified_record(lambda record: record.update(width=0))

    def test_rejects_unknown_section_instead_of_guessing_layout(self):
        with self.assertRaisesRegex(ValueError, "unsupported section"):
            self.validate_modified_record(
                lambda record: record["sections"].append({"id": "unknown"})
            )

    def test_rejects_duplicate_sections(self):
        with self.assertRaisesRegex(ValueError, "duplicate sections"):
            self.validate_modified_record(
                lambda record: record["sections"].append(record["sections"][0])
            )


if __name__ == "__main__":
    unittest.main()
