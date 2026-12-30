# Third-party notices

Templinio is licensed as a whole under `AGPL-3.0-only`, but the following third-party works keep
their own licenses.

## Data

- **GitHub Advisory Database**, via OSV.dev — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  [Angular advisories](https://github.com/advisories) are enriched by OSV.dev and normalized
  by Templinio. We select fields and normalize aliases. Each record in the
  [published dataset](apps/web/public/security/advisories.json) credits its provider and links to
  the original advisory, the upstream file and the license. External links carry their own terms.


- **endoflife.date API response and project data** — MIT License; source:
  <https://github.com/endoflife-date/endoflife.date>. Each published snapshot also carries its
  source URL, retrieval time, and license URL. Linked upstream material may have different terms.

## Fonts

- **Cinzel**, distributed through `@fontsource/cinzel` — SIL Open Font License 1.1.
- **IBM Plex Sans**, distributed through `@fontsource/ibm-plex-sans` — SIL Open Font License 1.1.
- **IBM Plex Mono**, distributed through `@fontsource/ibm-plex-mono` — SIL Open Font License 1.1.

The npm packages include their complete license texts in the installed dependency tree.

## Direct runtime libraries

- Next.js and React — MIT License.
- Zod — MIT License.
- node-semver — ISC License.

Transitive dependency notices can be inspected from the pinned `package-lock.json`. This file is
not a replacement for the license files shipped with those dependencies.
