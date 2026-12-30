# Changelog

## Unreleased — Security v0.3

### Added

- The `/security` explorer and four static advisory pages for selected GitHub-reviewed
  `@angular/core` records. Search by package, description, GHSA or CVE and filter by GitHub
  severity. Filter links carry the search through each detail page. Version inputs stay local.
- Per-branch ranges, literal affected versions, fix boundaries, CVSS vectors and publication
  histories. Fixed-release dates link to the Angular changelog when independently verified.
  Missing evidence stays unknown. Withdrawn records retain their historical evidence.
- A separate, optional publication lane on the Angular timeline. Atlas displays the sample
  scope on technology pages and links Angular release cycles to version comparison.
- A versioned, attributed JSON download at `/security/advisories.json`, a public JSON Schema
  at `/schemas/security.schema.json` and a bounded manual refresh with offline validation.
- Separate weekly and manual refreshes for Constellation and Security, with validated
  snapshots proposed through dataset-specific pull requests against `staging`. Constellation
  retains previous retrieval dates for sources awaiting review. Security requires every
  selected record to pass validation before replacing the aggregate.

### Coverage

The sample covers one npm package and four selected advisories. A match describes the version
evidence in one record. It cannot determine an application's exposure, installation state or
the effectiveness of a workaround. Other packages and omitted advisories remain unassessed.

## v0.2 — Constellation

### Added

- A curated graph of 15 conceptual relationships across 11 Atlas technologies, backed by eight
  first-party sources. Every relationship records its type, direction, evidence, and temporal
  validity, with unknown dates kept explicit.
- Graph filters, one- or two-hop exploration, an evidence list, edge details, and links to Atlas
  technology records. Known technologies without curated edges retain their focus and show an
  empty view.
- Four historical events covering a fork, license changes, and a project milestone, with links
  from the technology timelines to their separate evidence records.
- An independent Constellation `0.2.0` contract, cross-dataset reference validation, and
  deterministic JSON/Markdown publication under `/relationships`, with a public JSON Schema.

### Changed

- Catalog, timeline, release-cycle, and graph links preserve search and technology context in the
  URL. Timeline cycle selections, event types, zoom, cursor, and selected milestone can be shared
  and restored. Selecting another technology clears the previous timeline's filters and evidence
  selection.
- Responsive navigation exposes Constellation on narrow screens. Selecting an edge moves focus
  to its evidence details and respects reduced-motion preferences.
- The Atlas snapshot includes the reviewed refresh merged through PR #4. Automated lifecycle
  refreshes remain separate from curated Constellation claims.

### Scope and limitations

Relationships are product-level, curated claims. They do not compose into resolved dependencies,
prove compatibility across release cycles, or establish security impact. A missing edge means no
claim is recorded. Historical context is distinct from lifecycle support events. Vulnerability
advisories and project dependency analysis remain future milestones.

## v0.1 — Atlas

- Searchable catalog of 15 technologies and 390 release-cycle records, with support policies,
  lifecycle timelines, explicit uncertainty, sources, and retrieval dates.
- Versioned JSON/Markdown snapshots, JSON Schema, `/resources`, and `llms.txt`.
- A bounded, idempotent lifecycle ETL and a weekly refresh workflow that opens reviewed snapshot
  pull requests against `staging`.
