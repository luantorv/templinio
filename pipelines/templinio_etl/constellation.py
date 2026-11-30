# SPDX-License-Identifier: AGPL-3.0-only

"""Validate and publish the curated Constellation snapshot."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from .io import publish_json, publish_text
from .validate import (
    DatasetValidationError,
    validate_constellation,
)

RELATIONSHIP_LABELS = {
    "framework-for": "Framework for",
    "official-client-for": "Official client for",
}
HISTORICAL_EVENT_LABELS = {
    "fork": "Fork",
    "license-change": "License change",
    "milestone": "Milestone",
}


def catalog_technology_ids(catalog: dict[str, Any]) -> set[str]:
    technologies = catalog.get("technologies")
    if not isinstance(technologies, list) or not technologies:
        raise DatasetValidationError("catalog.technologies: expected a non-empty array")
    technology_ids = {
        technology.get("id")
        for technology in technologies
        if isinstance(technology, dict) and isinstance(technology.get("id"), str)
    }
    if len(technology_ids) != len(technologies):
        raise DatasetValidationError("catalog.technologies: invalid or duplicate id")
    return technology_ids


def render_constellation_markdown(
    dataset: dict[str, Any],
    catalog: dict[str, Any],
) -> str:
    technology_names = {
        technology["id"]: technology["name"] for technology in catalog["technologies"]
    }
    source_names = {source["id"]: source["name"] for source in dataset["sources"]}
    lines = [
        "# Templinio Constellation relationships",
        "",
        "A curated graph of source-backed conceptual relationships and historical events.",
        "",
        f"- Schema: `{dataset['schemaVersion']}`",
        f"- Generated: `{dataset['generatedAt']}`",
        "- A relationship records a documented connection, not transitive dependency, "
        "compatibility, or impact.",
        "",
        "## Relationships",
        "",
        "| From | Relationship | To | Valid from | Valid until | Evidence |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for relationship in dataset["relationships"]:
        validity = relationship["validity"]
        start = validity["start"]["date"] or validity["start"]["status"].title()
        end = validity["end"]["date"] or validity["end"]["status"].title()
        evidence = ", ".join(source_names[source_id] for source_id in relationship["sourceIds"])
        lines.append(
            f"| {technology_names[relationship['fromTechnologyId']]} | "
            f"{RELATIONSHIP_LABELS[relationship['kind']]} | "
            f"{technology_names[relationship['toTechnologyId']]} | {start} | {end} | {evidence} |"
        )

    lines.extend(
        [
            "",
            "## Historical events",
            "",
            "| Date | Type | Technologies | Event | Evidence |",
            "| --- | --- | --- | --- | --- |",
        ]
    )
    for event in dataset["historicalEvents"]:
        event_date = event["date"] or "Unknown"
        technologies = ", ".join(
            technology_names[technology_id] for technology_id in event["technologyIds"]
        )
        evidence = ", ".join(source_names[source_id] for source_id in event["sourceIds"])
        lines.append(
            f"| {event_date} | {HISTORICAL_EVENT_LABELS[event['type']]} | "
            f"{technologies} | {event['title']} | {evidence} |"
        )

    lines.extend(["", "## Sources", ""])
    for source in dataset["sources"]:
        lines.append(
            f"- [{source['name']}]({source['url']}) — retrieved {source['retrievedAt']}; "
            f"license [{source['license']}]({source['licenseUrl']})"
        )
    lines.extend(
        [
            "",
            "## Limitations",
            "",
            "Coverage is deliberately incomplete. An absent edge or event means only that this "
            "curated",
            "dataset does not currently contain that claim. Relationships do not compose, "
            "establish",
            "version compatibility, or imply dependency or security impact.",
        ]
    )
    return "\n".join(lines) + "\n"


def publish_constellation(
    dataset: dict[str, Any],
    catalog: dict[str, Any],
    schema: dict[str, Any],
    destination: Path,
) -> None:
    validate_constellation(dataset, catalog_technology_ids(catalog))
    publish_json(dataset, destination / "relationships" / "constellation.json")
    publish_text(
        render_constellation_markdown(dataset, catalog),
        destination / "relationships" / "constellation.md",
    )
    publish_json(schema, destination / "schemas" / "constellation.schema.json")
