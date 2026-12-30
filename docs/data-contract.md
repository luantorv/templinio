# Atlas, Constellation and Security data contracts

Atlas publishes the same validated snapshot in JSON and Markdown. JSON is the normative format;
Markdown is a deterministic projection for reading and text-oriented tools.

## Discovery

- `/datasets/catalog.json` and `/datasets/catalog.md` contain the complete curated catalog.
- `/datasets/{technology-id}.json` and `.md` contain one technology.
- `/schemas/templinio.schema.json` exposes the JSON Schema for independent validation.
- `/llms.txt` lists canonical resources and the minimum temporal semantics an agent must preserve.
- `/relationships/constellation.json` and `.md` publish the curated conceptual relationship graph.
- `/schemas/constellation.schema.json` exposes its independent JSON Schema.
- `/security/advisories.json` provides the curated Angular advisory selection.
- `/schemas/security.schema.json` provides its Draft 2020-12 structural JSON Schema.

## Security 0.3.0

Security has its own `schemaVersion`. Its scope is the assertion that Atlas technology `angular`
maps to npm `@angular/core` for the selected records. Each item contains the provider's GitHub
rating, the normalized advisory and attribution metadata. Preserve `source` alongside the record,
including the modification notice and license link. `source.retrievedAt` measures the age of the
local copy. `advisory.modified` is the upstream record timestamp.

The snapshot preserves the [OSV event model](https://ossf.github.io/osv-schema/#evaluation).
A literal version or any matching range provides positive evidence. An introduction is inclusive.
A fixed boundary is exclusive, a last affected boundary is inclusive, and a limit alone cannot
prove a fix. A zero introduction starts at the beginning of version history. Check withdrawals
first. Preserve aliases within each record, including multiple identifiers for one issue.
Missing values remain unknown. Empty lists can reflect incomplete coverage.

Regenerate the canonical and public schemas with `npm run security:schema`. The portable schema
covers record structure. Repository validation additionally enforces the reviewed ID list, exact
attribution, package identity, event combinations and mutually exclusive severity scopes.
Tests check both schema copies against the generated contract and the actual public data.
See [comparison semantics](architecture.md#security-advisory-normalization-and-matching) and
[refresh policy](data-sources.md#github-advisory-database-via-osvdev).

## Version 0.2.0

The root `schemaVersion` identifies the wire contract. Version `0.2.0` adds explicit policy labels,
LTS start, active-support end, extended-support end, maintenance state, and support-stage status.
Consumers must reject unsupported versions rather than silently reinterpret fields.

Dates are ISO 8601 calendar dates. `null` means unknown unless the associated support status is
`not-applicable`. An event date carries one of `occurred`, `scheduled`, `estimated`, or `unknown`;
a scheduled date is sourced but is not guaranteed to happen.

Entity references use stable lowercase identifiers. Every factual entity references at least one
source, and every source records its retrieval timestamp, URL, and license metadata.

## Limits

The catalog is curated, not exhaustive. It retains a normalized subset of endoflife.date rather
than mirroring the provider. Policy labels describe the stages published by the source, but do not
model commercial eligibility, compatibility, or security posture.

## Constellation version 0.2.0

Constellation is a separate snapshot so the automated Atlas lifecycle refresh cannot overwrite
human-curated relationship claims. Each relationship connects two stable Atlas technology
identifiers, has an explicit direction, one narrow kind and summary, a temporal validity window,
and at least one source in the same snapshot. A validity boundary records whether its date
occurred, is estimated, is ongoing, or is unknown; an unknown boundary must not be filled by
inference. The runtime validator additionally rejects self-links, duplicate identifiers,
inconsistent date windows, dangling source references, and technology identifiers absent from
Atlas.

`framework-for` states that the source identifies one technology as a framework for the other.
`official-client-for` states that the target project or vendor documents an officially maintained
client or connector for the source technology. Direction communicates the phrase; it does not
claim package dependency or runtime data flow.

The graph is intentionally open-world. A missing edge means no claim is present in this curated
snapshot, not that the technologies are incompatible. Edges do not compose, apply to every
release cycle, or establish security impact.

Historical events are independent records for sourced forks, license changes, and project
milestones. They can relate one or more Atlas technologies to named external entities, but they
are not lifecycle support events and do not create graph edges. Event and relationship selections
are encoded in Constellation URLs so Atlas records, timelines, and the graph can link to the same
evidence record.

The canonical source is `data/constellation.json`. `npm run constellation:publish` validates its
Atlas references and schema before deterministically publishing the JSON and Markdown projections.
