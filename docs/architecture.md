# Atlas architecture

Templinio is static-first. Atlas extends the Foundation path without adding a runtime service:

```text
curated product config → endoflife.date v1 product responses
                                  ↓
                normalization → per-product validation
                                  ↓
                    aggregate + reference validation
                                  ↓
       atomic product JSON/Markdown → aggregate JSON published last
                                  ↓
        Next.js static build ← shared Zod schema at build time
                                  ↓
     catalog + technology/cycle pages + resources + portable `out/`
```

## Boundaries

- `packages/schema` owns the browser/runtime contract and referential checks used by TypeScript.
- `data/schemas` owns the canonical JSON Schema; CI checks that the deployed copy under
  `/schemas` is identical.
- `pipelines/templinio_etl` does not import application code and uses only Python's standard
  library. It validates before an atomic `os.replace`, so a partial write cannot become public.
- `data/catalog.json` bounds the products fetched and owns original short descriptions.
- `apps/web` reads the committed aggregate snapshot at build time. It has no server functions or
  database, and visitors never call the source API.

The Python validator deliberately duplicates a small set of invariants from the Zod schema. This
keeps publication independent from Node.js while cross-language fixture tests reveal drift.

## Temporal semantics

A missing date is `null` and its event is explicitly `unknown`. A future date from a source is
`scheduled`, not guaranteed. `estimated` is reserved for sources that explicitly characterize a
date as an estimate. `not-applicable` means the provider does not define that support stage for
the cycle; `unknown` means it cannot be established. Templinio does not infer support stages that
a provider does not publish.

## Failure behavior

Network, decoding, normalization, or validation errors stop before publication. Each file uses an
atomic replacement; the aggregate consumed by the site is published only after every individual
snapshot succeeds. The API client uses a finite timeout, a fixed HTTPS origin, bounded concurrency,
and capped exponential retries for rate limits and transient network or hosting failures. Permanent
HTTP errors fail immediately.

Atlas, Constellation and Security have separate [scheduled and manual refreshes](privacy-and-operations.md#weekly-data-updates).
Each candidate starts from `staging` and runs the full repository checks before a bot opens or
updates a dataset-specific pull request. The committed copy remains the last reviewed publication.
The browser warns when the lifecycle or Security snapshot reaches 14 days of age.

## Constellation boundary

Constellation is a reviewed static dataset with a deterministic publication step:

```text
first-party documentation → curated relation/event + source records
                                      ↓
                   schema + Atlas reference validation
                                      ↓
             deterministic JSON/Markdown publication
                                      ↓
               graph + Atlas historical context lane
```

Keeping `/relationships/constellation.json` separate from `/datasets/catalog.json` prevents the
weekly lifecycle refresh from erasing curated claims. The web build validates both snapshots and
their cross-dataset technology references before generating the graph. The interface provides an
accessible evidence list for every filtered edge, bounded one- or two-hop traversal, and
shareable selections. Historical context remains separate from lifecycle support events. No
graph traversal is interpreted as an additional claim or as a resolved package dependency.

## Security snapshot and coverage

The Security 0.3.0 dataset lives at `/security/advisories.json`. Its
[Zod contract](../packages/security/src/snapshot.ts) checks the exact reviewed set and attribution.
The static web build validates that the covered technology exists in the Atlas catalog. This
package mapping is explicit. Constellation edges and release-cycle labels never extend coverage.
The oldest retrieval time controls the freshness warning. Public JSON and static pages use the
same records and tests verify the normalized round trip.

The optional Atlas lane groups publications on the same UTC day into a single count with a
link to the corresponding evidence. Unknown dates stay in the text list. Each advisory keeps
its own publication, modification and withdrawal dates. The timeline distinguishes OSV fix
versions from release dates independently recorded in the
[Angular changelog](https://github.com/angular/angular/blob/main/CHANGELOG.md) and its
[archived entries](https://github.com/angular/angular/blob/12.0.0/CHANGELOG.md).
A missing changelog entry leaves the date unknown. Publication, discovery, mitigation,
patch release and local installation are distinct facts.

## Security advisory normalization and matching

`osvAdvisorySchema.safeParse(input)` in `@templinio/security` validates one local record against
the [OSV subset](https://ossf.github.io/osv-schema/) used for version matching. It preserves the
original ID, deduplicates and sorts aliases within that record, and keeps records independent even
when they share an alias. Related and upstream IDs are excluded from the alias list.

The record requires a UTC modification timestamp. Missing publication dates and summaries become
`null`. A withdrawal timestamp remains attached to its record. Ratings retain the supplied method,
score string and optional source at either advisory or package scope. An empty rating list means
the source supplied no rating at that scope. Each fix stays attached to its package and range.
The schema accepts HTTP(S) references and requires a package name and ecosystem for every affected
entry. Invalid input fails as a unit so dropping a malformed range cannot silently narrow coverage.

`matchNpmAdvisory(name, version, advisory)` evaluates a single OSV
record. A UTC withdrawal timestamp yields `withdrawn` before version matching. The evaluator
checks every entry with the exact npm package name and ecosystem. A version matches if it is
listed verbatim in `versions` or falls inside an affected range. Missing package evidence yields
`unknown`. Pass the parsed record to the matcher after successful validation.

`matchNpmRanges(version, ranges)` evaluates just the supplied ranges for a known package.
It uses [OSV events](https://ossf.github.io/osv-schema/#evaluation)
and [SemVer precedence](https://semver.org/#spec-item-11), including prereleases. Each supported
range consists of alternating introductions and optional closures in version order.

| Result | Evidence from the supplied versions and ranges |
| --- | --- |
| `confirmed` | An exact version is listed or falls inside at least one supported interval. |
| `not_affected` | All supplied evidence for the package can be evaluated and excludes the exact version. |
| `potential` | An npm constraint is unresolved or a GIT or ECOSYSTEM range needs another comparator. |
| `unknown` | Evidence is missing, malformed, ambiguous or beyond the comparator's numeric precision. |

A positive match takes precedence over incomplete evidence. Otherwise unknown evidence takes
precedence over potential matches. Results describe version membership only. Exploitability and
the installation of a fix require independent evidence.

## Shareable exploration

The catalog, technology timelines, release-cycle pages, and Constellation carry exploration state
in query parameters. They remain static pages: the browser restores the view after hydration,
without a server, account, or local-storage dependency. Internal exploration links preserve the
catalog query and focused technology. Selecting a different technology clears the previous
technology's timeline parameters and evidence selection. Technology routes take precedence over
a conflicting `technology` parameter.

| Parameter | View / meaning |
| --- | --- |
| `q` | Catalog search text |
| `technology` | Shared Atlas technology identifier; omission means no graph focus |
| `kind`, `depth` | Graph relationship kind and bounded traversal depth (1 or 2) |
| `relationship`, `event` | Exclusive graph edge or historical-event selection |
| `cycles` | Comma-separated timeline release-cycle identifiers |
| `milestones` | Comma-separated lifecycle event types shown in the timeline |
| `zoom`, `cursor` | Timeline scale (1–3 in 0.5 steps) and ISO calendar cursor date |
| `milestone` | Selected lifecycle event, distinct from a Constellation historical `event` |

For example, `/atlas?q=Node.js` restores a search, and
`/atlas/nodejs?technology=nodejs&cycles=nodejs-26&milestones=release&zoom=2&cursor=2026-05-05&milestone=nodejs-26-release`
restores a timeline view. Following its Constellation link and returning to the same technology
retains that view. Graph filters preserve the timeline while the focused technology is unchanged.
Known technologies with no curated edges retain their focus and show an empty relationship view.

Absent parameters use the view defaults; `cycles=` and `milestones=` explicitly clear those
selections. Unknown identifiers and invalid values are ignored or fall back to defaults. Cursor
dates must be real calendar dates within the lifecycle dataset's year range. A selected lifecycle
event is cleared when its cycle or type is filtered out. Browser Back/Forward restores discrete
filter changes; text entry, zoom, and cursor edits replace the current history entry. URLs contain
the visible search text, so users should review them before sharing.
