// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { matchNpmAdvisory, osvAdvisorySchema } from "../src/index";

const record = { id: "x_TEST-001", modified: "2026-12-10T10:20:30.123456Z" };
const pkg = { ecosystem: "npm", name: "@example/widget" };
const range = { type: "SEMVER", events: [{ introduced: "0" }, { fixed: "1.1.0" }] };
const rating = { type: "CVSS_V3", score: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:C/C:H/I:N/A:N", source: "CNA" };

describe("OSV normalization", () => {
  it("keeps record identity separate from aliases and related records", () => {
    const aliases = ["GHSA-xxxx-yyyy-zzzz", "CVE-2026-0001", record.id, "CVE-2026-0001"];
    const advisory = osvAdvisorySchema.parse({
      ...record,
      aliases,
      related: ["CVE-2026-0002"],
      upstream: ["CVE-2026-0003"],
      database_specific: { severity: "HIGH" },
    });
    expect(advisory).toEqual({
      ...record,
      aliases: ["CVE-2026-0001", "GHSA-xxxx-yyyy-zzzz"],
      published: null,
      summary: null,
      affected: [],
      references: [],
      severity: [],
    });
    expect(matchNpmAdvisory(pkg.name, "1.0.0", advisory)).toBe("unknown");
  });

  it("keeps fixes scoped to their ranges and preserves package severity through JSON", () => {
    const advisory = osvAdvisorySchema.parse({
      ...record,
      published: "2026-12-01T00:00:00Z",
      affected: [
        { package: pkg, ranges: [range], versions: ["2.0.0"], severity: [rating] },
        { package: { ...pkg, name: "other" }, versions: ["1.1.0"] },
      ],
      references: [{ type: "ADVISORY", url: "https://example.org/advisory" }],
    });
    expect(advisory.affected[0].ranges).toEqual([range]);
    expect(advisory.affected[0].severity).toEqual([rating]);
    expect(advisory.affected[1].severity).toEqual([]);
    expect(advisory.references[0].url).toBe("https://example.org/advisory");
    expect(osvAdvisorySchema.parse(JSON.parse(JSON.stringify(advisory)))).toEqual(advisory);
    expect(matchNpmAdvisory(pkg.name, "1.0.0", advisory)).toBe("confirmed");
    expect(matchNpmAdvisory(pkg.name, "1.1.0", advisory)).toBe("not_affected");
    expect(matchNpmAdvisory(pkg.name, "2.0.0", advisory)).toBe("confirmed");
  });

  it("preserves a withdrawn record with multiple scoring methods and no package data", () => {
    const severity = [rating, { type: "Ubuntu", score: "medium" }];
    const withdrawn = "2026-12-05T00:00:00Z";
    const advisory = osvAdvisorySchema.parse({ ...record, withdrawn, severity });
    expect(advisory.severity).toEqual(severity);
    expect(advisory.withdrawn).toBe(withdrawn);
    expect(matchNpmAdvisory(pkg.name, "1.0.0", advisory)).toBe("withdrawn");
  });

  it("preserves unsupported comparisons and incomplete package evidence", () => {
    const git = { type: "GIT", repo: "https://example.org/repo", events: [{ introduced: "0" }] };
    const advisory = osvAdvisorySchema.parse({ ...record, affected: [{ package: pkg, ranges: [git] }] });
    expect(matchNpmAdvisory(pkg.name, "1.0.0", advisory)).toBe("potential");
    const incomplete = osvAdvisorySchema.parse({ ...record, affected: [{ package: pkg }] });
    expect(matchNpmAdvisory(pkg.name, "1.0.0", incomplete)).toBe("unknown");
  });

  it.each([
    { id: "../invalid" },
    { modified: undefined },
    { published: "2026-02-30T00:00:00Z" },
    { withdrawn: "2026-12-01T12:30:00+03:00" },
    { aliases: ["bad id"] },
    { references: [{ type: "WEB", url: "javascript:void(0)" }] },
    { severity: [{ type: "CVSS_V3", score: 9.5 }] },
    { severity: [rating], affected: [{ package: pkg, severity: [rating] }] },
    { affected: [{ versions: ["1.0.0"] }] },
    { affected: [{ package: pkg, versions: [" 1.0.0"] }] },
  ])("rejects invalid metadata %j", (fields) => {
    expect(osvAdvisorySchema.safeParse({ ...record, ...fields }).success).toBe(false);
  });

  it.each([
    { type: "GIT", events: [{ introduced: "0" }] },
    { type: "SEMVER", events: [{ fixed: "1.0.0" }] },
    { type: "SEMVER", events: [{ introduced: "0", fixed: "1.0.0" }] },
    { type: "SEMVER", events: [{ introduced: "0" }, { fixed: "1.0.0" }, { last_affected: "2.0.0" }] },
  ])("rejects ambiguous range structure %j", (invalid) => {
    const affected = [{ package: pkg, ranges: [range, invalid] }];
    expect(osvAdvisorySchema.safeParse({ ...record, affected }).success).toBe(false);
  });
});
