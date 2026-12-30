# SPDX-License-Identifier: AGPL-3.0-only

from __future__ import annotations

import json
import os
import tempfile
import unittest
from contextlib import redirect_stdout
from email.message import Message
from io import BytesIO, StringIO
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

from pipelines.templinio_etl import review

ROOT = Path(__file__).parents[2]
CATALOG = ROOT / "apps/web/public/datasets/catalog.json"
SAMPLE = ROOT / "data/constellation.json"


class Page(BytesIO):
    status = 200

    def __init__(self, body: bytes, content_type: str = "text/html") -> None:
        super().__init__(body)
        self.headers = Message()
        self.headers["Content-Type"] = content_type


class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.enterContext(redirect_stdout(StringIO()))
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.summary = Path(temporary.name) / "summary.md"
        summary = patch.dict(os.environ, {"GITHUB_STEP_SUMMARY": str(self.summary)})
        summary.start()
        self.addCleanup(summary.stop)
        self.path = Path(temporary.name) / SAMPLE.name
        self.initial = SAMPLE.read_bytes()
        self.path.write_bytes(self.initial)
        self.dataset = json.loads(self.initial)

    def test_validates_all_claim_markers_and_limits_body_size(self):
        with patch.object(review, "build_opener") as opener:
            request = opener.return_value.open
            url = next(iter(review.EVIDENCE.values()))[0]
            request.return_value = Page(b"<p>One &amp; <b>two</b></p> three")
            review.check_page(url, ("one & two", "Three"))
            self.assertEqual(request.call_args.args[0].full_url, url)
            self.assertEqual(request.call_args.kwargs["timeout"], 12)
            for page in [
                Page(b"<p>One</p><script>two</script><style>two</style>"),
                Page(b"One two", "application/json"),
                Page(b"One two" + b" " * review.MAX_BYTES),
                Page(b"One two\xff"),
            ]:
                request.return_value = page
                with self.assertRaises(ValueError):
                    review.check_page(url, ("one", "two"))

    def test_rechecks_only_pinned_evidence_and_keeps_blocked_dates(self):
        blocked = self.dataset["sources"][0]

        def respond(url, markers):
            if url == blocked["url"]:
                raise HTTPError(url, 403, "Forbidden", None, None)
            self.assertTrue(markers)

        with patch.object(review, "check_page", side_effect=respond) as check:
            review.refresh_constellation(self.path, CATALOG)
        self.assertEqual(check.call_count, len(review.EVIDENCE))
        self.assertIn(f"{blocked['id']} (HTTP 403)", self.summary.read_text())
        refreshed = json.loads(self.path.read_text())
        self.assertEqual(refreshed["sources"][0], blocked)
        self.assertNotEqual(refreshed["generatedAt"], self.dataset["generatedAt"])
        for item in self.dataset["sources"][1:]:
            item["retrievedAt"] = refreshed["generatedAt"]
        self.dataset["generatedAt"] = refreshed["generatedAt"]
        self.assertEqual(refreshed, self.dataset)

    def test_no_verified_sources_leaves_the_editorial_file_intact(self):
        with (
            patch.object(review, "check_page", side_effect=TimeoutError()),
            self.assertRaisesRegex(RuntimeError, "No Constellation"),
        ):
            review.refresh_constellation(self.path, CATALOG)
        self.assertEqual(self.path.read_bytes(), self.initial)

    def test_rejects_a_new_target_before_making_any_request(self):
        self.dataset["sources"][0]["url"] = "https://example.org/other"
        self.path.write_text(json.dumps(self.dataset))
        with (
            patch.object(review, "check_page") as check,
            self.assertRaisesRegex(ValueError, "reviewed selection"),
        ):
            review.refresh_constellation(self.path, CATALOG)
        check.assert_not_called()
