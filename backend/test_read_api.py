"""Verify read API boundaries and grouped section retrieval without database writes."""

import json
import unittest
from unittest.mock import Mock, patch

from psycopg import OperationalError

from app.main import app
from app.repository import attach_sections


async def request(path, method="GET", query=b""):
    messages = []

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        messages.append(message)

    await app({
        "type": "http", "asgi": {"version": "3.0", "spec_version": "2.3"},
        "http_version": "1.1", "scheme": "http", "method": method,
        "path": path, "raw_path": path.encode(), "root_path": "",
        "query_string": query,
        "headers": [(b"origin", b"http://127.0.0.1:5173")],
        "server": ("127.0.0.1", 8000), "client": ("127.0.0.1", 12345),
    }, receive, send)
    start = next(message for message in messages if message["type"] == "http.response.start")
    body = b"".join(message.get("body", b"") for message in messages if message["type"] == "http.response.body")
    return start["status"], dict(start["headers"]), json.loads(body)


class ReadApiTests(unittest.IsolatedAsyncioTestCase):
    async def test_database_failure_returns_safe_503_with_cors(self):
        with patch("app.main.list_planners", side_effect=OperationalError("private connection details")):
            status, headers, body = await request("/api/planners")
        self.assertEqual(status, 503)
        self.assertEqual(headers[b"access-control-allow-origin"], b"http://127.0.0.1:5173")
        self.assertNotIn("private", json.dumps(body))

    async def test_missing_planner_returns_404(self):
        with patch("app.main.get_planner", return_value=None):
            status, _, body = await request("/api/planners/999")
        self.assertEqual(status, 404)
        self.assertEqual(body, {"detail": "Planner not found"})

    async def test_invalid_size_never_calls_repository(self):
        with patch("app.main.list_planners") as repository:
            status, _, _ = await request("/api/planners", query=b"size_id=hello")
        self.assertEqual(status, 422)
        repository.assert_not_called()

    async def test_writing_to_catalogue_is_not_exposed(self):
        status, _, _ = await request("/api/planners", method="POST")
        self.assertEqual(status, 405)


class SectionRetrievalTests(unittest.TestCase):
    def test_many_planners_share_one_section_query_and_empty_sections_stay_empty(self):
        cursor = Mock()
        cursor.fetchall.return_value = [
            {"planner_id": 1, "key": "monthly_calendar", "position": 1},
            {"planner_id": 1, "key": "notes", "position": 2},
        ]
        planners = [{"id": 1}, {"id": 2}]
        attach_sections(cursor, planners)
        cursor.execute.assert_called_once()
        self.assertEqual(cursor.execute.call_args.args[1], ([1, 2],))
        self.assertEqual(len(planners[0]["sections"]), 2)
        self.assertEqual(planners[1]["sections"], [])

    def test_empty_collection_needs_no_section_query(self):
        cursor = Mock()
        attach_sections(cursor, [])
        cursor.execute.assert_not_called()


if __name__ == "__main__":
    unittest.main()
