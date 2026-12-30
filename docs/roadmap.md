# Public roadmap

Templinio is developed in independently useful, publishable increments. Dates are intentionally
not promised.

| Version | Milestone | Status | Outcome |
| --- | --- | --- | --- |
| v0.0 | Foundation | Complete | Reproducible build, data contract, source pilot, accessible visual base |
| v0.1 | Atlas | Released | Searchable lifecycle catalog, technology pages, timeline, JSON/Markdown data |
| v0.2 | Constellation | Released | Sourced conceptual relationships and graph exploration |
| v0.3 | Security | Implemented · release pending | Normalized advisories, ranges, fixes, and explicit uncertainty |
| v0.4 | Workspace | Planned | Private, local analysis of npm manifests and lockfiles |
| v0.5 | Navigator | Planned | Explainable, constrained migration plan candidates |
| v0.6 | Roadmap | Planned | Reproducible maintenance stages and target dates |
| v0.7 | Interface | Planned | Versioned API, SDK, CLI, and explicit MCP tools |
| v0.8+ | Expansion | Planned | Additional ecosystems and formats based on demonstrated demand |

Atlas and Constellation are released. Security v0.3 meets its initial functional criteria on
`feat/security`. The first sample connects four reviewed `@angular/core` advisories to Angular
in Atlas. Other packages remain outside coverage.

## Security v0.3 progress

- [x] Normalize OSV identifiers, aliases, withdrawal status, affected ranges, severity and fixes.
- [x] Explore records and inspect publication, mitigation and fix evidence with unknown dates visible.
- [x] Link advisory publications to the Angular timeline and show the coverage boundary in Atlas.
- [x] Compare npm versions locally with boundary and ambiguity tests.
- [x] Distinguish a release from a local installation and a version match from exploitability.
- [x] Document redistribution terms and cap refreshes to the reviewed selection.
- [ ] Validate the hosted preview and complete the production release with a verified tag.

The [changelog](../CHANGELOG.md) specifies this increment's coverage. The
[refresh procedures](privacy-and-operations.md#weekly-data-updates) are independent of a release.

Atlas remains a valid standalone product even if later milestones are never built. Relationship
graphs do not prove dependency or security impact, advisory matches do not prove exploitability,
and plans will not claim guaranteed compatibility without real application tests.
