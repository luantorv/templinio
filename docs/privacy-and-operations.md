# Privacy and operations

## Privacy baseline

The site is a static export. It has no account system, analytics, advertising, cookies,
server-side functions, or user file input. The only browser storage is the local theme preference
under `templinio-theme`. External links are explicit; lifecycle data is fetched during the ETL,
not by a visitor's browser. As with any hosted static site, the hosting and DNS providers may
process ordinary request metadata such as IP address and user agent under their own policies.

Security compares npm versions in browser memory against a static, curated snapshot.
The comparison field is excluded from generated links, browser storage and network lookups.
Advisory searches and selected severities do enter the URL as `advisory` and `severity`. They
can appear in history, shared links and hosting logs. Use public identifiers in the search field.
Manual and scheduled Security refreshes contact OSV with the pinned public advisory IDs.

Future project imports are expected to run locally. They must not be uploaded or queried against
external services by default, and package names that may be private require an explicit privacy
decision before network lookup.

## Weekly data updates

| Workflow | Monday UTC | Review branch | Local equivalent |
| --- | --- | --- | --- |
| Update Atlas data | 07:17 | `automation/atlas-data` | `npm run etl:catalog` |
| Update Constellation data | 08:17 | `automation/constellation-data` | `npm run etl:constellation` |
| Update Security data | 09:17 | `automation/security-data` | `npm run etl:security` then `npm run security:publish` |

Each workflow also offers **Run workflow** in GitHub Actions. GitHub discovers scheduled jobs on
the [default branch](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
Install the entry points and shared workflow on `main` and the matching ETL on `staging` before
using the schedules. Enable GitHub Actions to create pull requests. The shared job checks out
`staging`, stages only the selected dataset, runs `npm run check` and checks the diff. The job
allows 20 minutes. It runs once per dataset at a time. The write token is exposed to the
publication step only. Bot pushes use a lease and target the three dedicated branches.

A clean diff ends the run. Changed retrieval times count as freshness evidence. The bot opens a PR
against `staging` or updates its existing head. Reserve the automation branches for generated
commits. For manual corrections, edit the source selection or editorial data through a separate
branch. Check source and license changes, retained dates, withdrawals, unexpected range changes
and the latest run summary before merging. The final release to production stays separate.
A failure keeps the previously reviewed aggregate in place. Resolve the source or validation
issue and rerun that dataset through **Run workflow**. If another update has landed, start again
from current `staging`. The full checks run before publication even when GitHub suppresses
follow-up events created by its built-in token.

## Budget

The operating budget is **USD 0/month** until the maintainer explicitly authorizes otherwise. Do
not attach a payment method, enable metered add-ons, analytics, image optimization, databases, or
on-demand services as part of an ordinary deployment.

The production landing is hosted on [Vercel Hobby](https://templinio.vercel.app/) for personal,
non-commercial use. As checked on 2026-11-25, its documented general limits include 100 GB fast
data transfer, 6,000 build minutes, 100 deployments per day, a 45-minute build limit, and a 100 MB
CLI source upload limit. The static proof is about 1.1 MB and contains no functions, comfortably
below the relevant build and file limits.

Limits and terms can change. Recheck [Vercel limits](https://vercel.com/docs/limits), the
[Hobby plan](https://vercel.com/docs/plans/hobby), and its non-commercial restriction periodically
and before changing the deployment model. If a free quota is exhausted, the expected response is
degraded availability or a paused update—not variable billing.

## Deployment status

As of 2026-11-26, `main` deploys to production and `staging` creates persistent preview
deployments. Vercel records the Git commit for each deployment, and the landing links to the
matching source repository. The initial production deployment was checked for a successful page
response, static assets, and a valid downloadable dataset.

Before each substantive public release:

- run `npm ci && npm run check` from a clean checkout;
- verify output size and that no secrets or private notes are in `apps/web/out`;
- connect only the personal Git repository allowed by Hobby terms;
- record the deployed commit and expose the matching source repository link;
- confirm analytics and paid features remain disabled;
- smoke-test source links, keyboard use, both themes, and a narrow viewport.
