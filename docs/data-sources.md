# Data source policy

Every source integration must record its provider, canonical record URL, retrieval timestamp,
license identifier, and license URL. Those fields describe the source record; they do not
relicense third-party material.

## endoflife.date catalog

Phase 1 integrates the bounded product list in `data/catalog.json` through documented v1 product
endpoints such as `https://endoflife.date/api/v1/products/nodejs/`. The list is deliberately
curated rather than mirroring the provider's complete catalog.

The API describes itself as MIT licensed and documents forward-compatible behavior within v1.
Clients must follow redirects, tolerate new fields and enum values, and handle `429` and temporary
hosting errors. The API is marked beta, so the recorded source fixture protects tests from network
and upstream changes.

Templinio republishes only a normalized subset of lifecycle facts and attribution. It does not
copy provider icons, upstream descriptions, identifiers, or the complete catalog. Descriptions
are maintained as original text in the local catalog configuration, and linked official policies
remain external. API v1.2.1 and its MIT notice were rechecked on 2026-11-27; the terms must be
rechecked before adding another provider or materially expanding the fields retained.

The ETL performs at most four product requests concurrently. A failed request, missing configured
product, invalid reference, or duplicate identifier stops the batch before publication. Product
snapshots are atomically replaced first and the aggregate `catalog.json` is replaced last; the
web build consumes only that aggregate. Requests retry `429`, temporary `5xx`, timeout, and network
failures up to four total attempts with a capped exponential delay; permanent HTTP errors are not
retried.

The scheduled refresh runs every Monday at 07:17 UTC and opens or updates a pull request against
`staging` only after the ETL and full repository checks pass. GitHub Actions must be allowed to
create pull requests in the repository settings. A snapshot at least 14 days old is visibly marked
as potentially stale in Atlas.

References:

- <https://endoflife.date/docs/api/v1/>
- <https://github.com/endoflife-date/endoflife.date/blob/master/LICENSE>
- <https://github.com/endoflife-date/endoflife.date/blob/master/CHANGELOG_API.md>

## GitHub Advisory Database via OSV.dev

Security publishes a curated sample of four [GitHub-reviewed advisories](https://github.com/advisories)
for the npm package `@angular/core`. GitHub distributes its advisory database under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Redistribution and adaptation require
credit, a license link, retention of applicable notices and an indication of changes. GitHub accepts
a link to the individual record for attribution. OSV.dev lists different licenses by provider.
Review the source and its notices separately before extending this selection.

Each public record carries the GitHub Advisory Database credit, advisory and upstream file links,
OSV API endpoint, UTC retrieval time, license and modification notice. OSV may enrich records.
Templinio selects fields, sorts and deduplicates aliases and omits the detailed narrative.
External references retain their own terms. Keep attribution with any redistributed records. The GitHub rating comes from
`database_specific.severity` and is separate from source-supplied CVSS vectors.

`npm run etl:security` uses Node.js 24 to fetch the four pinned IDs sequentially, once each,
from `https://api.osv.dev/v1/vulns/{id}`. OSV currently documents no rate limit.
The importer allows ten seconds including body transfer, caps decoded data at 512 KiB, and
rejects redirects. Any status other than 200, including 404, 429 and 5xx, ends the run without
retry. The browser and offline checks use the committed file. The manual importer and the
weekly Security job contact OSV only for the pinned IDs. The site needs no browser CORS access.

The importer verifies the primary ID, GitHub review flag, npm identity and upstream record path
on every affected entry. The modification date comes from OSV and the retrieval date from the
runner clock. A missing publication date remains unknown. A withdrawn advisory can replace the
active snapshot even when its affected list is empty. A failed fetch or validation leaves the
previous file intact. A successful run atomically replaces only the selected file in
`data/security-local/`, outside the published site. Review the staged files before running `npm run security:publish` offline.
This validates the exact selection, package and attribution, then atomically replaces
`apps/web/public/security/advisories.json`. A failed refresh can leave a mixture of retrieval dates
in staging. Re-run the fetch before publishing. Each record retains its own timestamp.
To remove coverage, edit the selection in `packages/security/src/snapshot.ts`, remove the local
file, regenerate the aggregate and review the diff. The [Security workflow](privacy-and-operations.md#weekly-data-updates)
performs both steps in a clean checkout. Tests use synthetic and committed data offline.

References:

- [GitHub Advisory Database terms](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features#github-advisory-database)
- [CC BY 4.0 attribution conditions](https://creativecommons.org/licenses/by/4.0/legalcode.en#s3)
- [OSV data sources](https://google.github.io/osv.dev/data/)
- [OSV API limits](https://google.github.io/osv.dev/api/)
- [OSV lookup by ID](https://google.github.io/osv.dev/get-v1-vulns/)

## Adding a source

Before integration, document:

1. API/data license and attribution requirements.
2. Whether normalized snapshots may be redistributed.
3. Rate limits, caching rules, CORS behavior, and expected failure codes.
4. Stable identity and date semantics, including unknown and future values.
5. A bounded fixture and removal procedure.

If redistribution is unclear, keep the integration local or link to the source instead of
publishing its records.

## Constellation sources

Conceptual relationships use first-party documentation and retain only a short original summary,
the relationship identifiers, and attribution metadata. The initial snapshot uses Django,
Kubernetes, MongoDB, MySQL, Redis, and Linux Foundation material. Their linked licenses or website
terms describe the source material and do not relicense Templinio's summaries.

Relationship review must confirm that the source supports the exact direction and kind being
recorded. Marketing associations, unsourced popularity claims, inferred transitive edges, and
version compatibility are out of scope. Source retrieval dates are updated only when a person or
automation has actually rechecked the page.

Forks, license changes, and historical milestones follow the same source policy but are modeled
as events rather than relationships. A historical event must identify its date status and source;
it must not be presented as a release-support milestone or used to infer a dependency edge.


### Rechecking Constellation evidence

`npm run etl:constellation` validates the curated file against Atlas before making requests.
The [reviewed selection](../pipelines/templinio_etl/review.py) pins the eight source IDs and exact
HTTPS URLs, with text markers for each documented claim. Recheck markers when editing a claim.
Each page gets one sequential request, a 12-second socket timeout and a 2 MiB response cap.
Redirects, HTTP failures, unavailable pages, non-HTML content or missing markers retain the
original `retrievedAt` and flag the source for human review in the job summary.
If all checks fail the command stops before writing the snapshot. Partial success changes only
confirmed retrieval timestamps and the aggregate generation time. The job republishes the JSON
and Markdown projections from the reviewed file. A marker check cannot approve a new claim,
change a license or infer a relationship. Review changes in meaning manually.
`npm run constellation:publish` remains the offline command for editorial updates.
