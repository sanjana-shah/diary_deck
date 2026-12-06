import os
import unittest
from unittest.mock import patch

from app.config import get_allowed_origins, get_database_url


class ConfigurationTests(unittest.TestCase):
    def test_public_origins_are_configurable_without_broad_wildcards(self):
        with patch.dict(os.environ, {
            "ALLOWED_ORIGINS": " https://paper-room.example/ ,http://127.0.0.1:5173, "
        }):
            self.assertEqual(get_allowed_origins(), [
                "https://paper-room.example", "http://127.0.0.1:5173"
            ])

    def test_missing_database_url_fails_without_exposing_credentials(self):
        with patch.dict(os.environ, {"DATABASE_URL": ""}):
            with self.assertRaisesRegex(RuntimeError, "not configured"):
                get_database_url()


if __name__ == "__main__":
    unittest.main()
