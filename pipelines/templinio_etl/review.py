# SPDX-License-Identifier: AGPL-3.0-only

"""Recheck the evidence selected by Constellation editors without deriving new claims."""

from __future__ import annotations

import json
import os
import re
from datetime import UTC, datetime
from html.parser import HTMLParser
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .constellation import catalog_technology_ids
from .io import load_json, publish_text
from .validate import validate_constellation

# Only these reviewed URLs may be requested. Each subsequent string must still be visible.
EVIDENCE = {
    "django-installation-docs": (
        "https://docs.djangoproject.com/en/6.0/topics/install/",
        "Django is a Python web framework",
    ),
    "kubernetes-client-libraries": (
        "https://kubernetes.io/docs/reference/using-api/client-libraries/",
        "officially maintained by Kubernetes",
        "kubernetes-client/csharp",
        "kubernetes/client-go",
        "kubernetes-client/javascript",
        "kubernetes-client/python",
    ),
    "mongodb-official-drivers": (
        "https://www.mongodb.com/docs/drivers/",
        "MongoDB officially supports client libraries",
        "C# Go Java Kotlin Node.js PHP Python Ruby Rust",
    ),
    "mysql-connectors": (
        "https://dev.mysql.com/doc/index-connectors.html",
        "Connector/NET",
        "Connector/Node.js",
        "Connector/Python",
    ),
    "kubernetes-ten-year-history": (
        "https://kubernetes.io/blog/2024/06/06/10-years-of-kubernetes/",
        "1.0 release on July 21st, 2015",
        "donated",
        "Cloud Native Computing Foundation",
    ),
    "linux-foundation-valkey-launch": (
        "https://www.linuxfoundation.org/press/linux-foundation-launches-open-source-valkey-community",
        "March 28, 2024",
        "form Valkey",
        "Redis 7.2.4",
        "(BSD) 3-clause",
    ),
    "mongodb-sspl-faq": (
        "https://www.mongodb.com/legal/licensing/server-side-public-license/faq",
        "Server Side Public License (SSPL)",
        "MongoDB Community Server",
        "on or after October 16, 2018",
    ),
    "redis-dual-license-announcement": (
        "https://redis.io/blog/redis-adopts-dual-source-available-licensing/",
        "March 20, 2024",
        "Starting with Redis 7.4",
        "RSALv2",
        "SSPLv1",
    ),
}
MAX_BYTES = 2 * 1024 * 1024


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class _PageText(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.hidden = False

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style"}:
            self.hidden = True

    def handle_endtag(self, tag):
        if tag in {"script", "style"}:
            self.hidden = False

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def check_page(url: str, markers: tuple[str, ...]) -> None:
    request = Request(url, headers={"Accept": "text/html", "User-Agent": "templinio-etl/0.3.0"})
    with build_opener(_NoRedirect()).open(request, timeout=12) as response:
        if response.status != 200 or response.headers.get_content_type() != "text/html":
            raise ValueError("expected HTTP 200 HTML")
        body = response.read(MAX_BYTES + 1)
        if len(body) > MAX_BYTES:
            raise ValueError("page exceeds 2 MiB")
        parser = _PageText()
        parser.feed(body.decode(response.headers.get_content_charset() or "utf-8"))
        parser.close()
    visible = " ".join(" ".join(parser.parts).split()).casefold()
    if not all(marker.casefold() in visible for marker in markers):
        raise ValueError("expected evidence missing, manual review required")


def refresh_constellation(path: Path, catalog: Path) -> None:
    original = path.read_text(encoding="utf-8")
    dataset = json.loads(original)
    technology_ids = catalog_technology_ids(load_json(catalog))
    validate_constellation(dataset, technology_ids)
    sources = dataset["sources"]
    if {source["id"]: source["url"] for source in sources} != {
        key: rule[0] for key, rule in EVIDENCE.items()
    }:
        raise ValueError("Constellation sources differ from the reviewed selection")

    retained: list[str] = []
    timestamp = datetime.now(UTC).isoformat(timespec="seconds")
    for source in sources:
        key = source["id"]
        url, *markers = EVIDENCE[key]
        try:
            check_page(url, tuple(markers))
        except (OSError, HTTPException, ValueError, LookupError) as error:
            reason = f"HTTP {error.code}" if isinstance(error, HTTPError) else type(error).__name__
            if isinstance(error, ValueError) and not isinstance(error, UnicodeError):
                reason = "unverified content"
            retained.append(f"{key} ({reason})")
            print(f"::warning::{key}: {reason}, previous retrieval retained. Review the source.")
            continue

        source["retrievedAt"] = timestamp
        print(f"verified: {key}")

    checked = len(sources) - len(retained)
    summary = f"Rechecked {checked}/{len(sources)} Constellation sources."
    if retained:
        summary += " Previous retrieval retained for " + ", ".join(retained) + "."
    print(summary)
    if step_summary := os.getenv("GITHUB_STEP_SUMMARY"):
        with Path(step_summary).open("a", encoding="utf-8") as report:
            print(summary, file=report)
    if not checked:
        raise RuntimeError("No Constellation evidence could be rechecked")
    dataset["generatedAt"] = timestamp
    validate_constellation(dataset, technology_ids)

    # Keep the hand-formatted editorial file readable in the weekly diff.
    dates = iter([dataset["generatedAt"], *(source["retrievedAt"] for source in sources)])
    updated = re.sub(
        r'("(?:generatedAt|retrievedAt)"\s*:\s*")[^"]+"',
        lambda match: f'{match[1]}{next(dates)}"',
        original,
    )
    if json.loads(updated) != dataset:
        raise ValueError("Unexpected date layout in the curated file")
    publish_text(updated, path)
