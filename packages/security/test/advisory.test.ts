// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { matchNpmAdvisory } from "../src/index";

const pkg = { ecosystem: "npm", name: "@example/widget" };
const listed = { package: pkg, versions: ["1.0.0", "3.0.0+build.2"] };
const interval = {
  package: pkg,
  ranges: [{ type: "SEMVER", events: [{ introduced: "2.0.0" }, { fixed: "2.0.1" }] }],
};

describe("npm package matching within an OSV advisory", () => {
  it("combines literal versions and ranges across repeated package records", () => {
    const advisory = { affected: [interval, listed] };
    expect(matchNpmAdvisory(pkg.name, "1.0.0", advisory)).toBe("confirmed");
    expect(matchNpmAdvisory(pkg.name, "2.0.0", advisory)).toBe("confirmed");
    expect(matchNpmAdvisory(pkg.name, "2.0.1", advisory)).toBe("not_affected");
    expect(matchNpmAdvisory(pkg.name, "3.0.0+build.2", advisory)).toBe("confirmed");
    expect(matchNpmAdvisory(pkg.name, "3.0.0+build.1", advisory)).toBe("not_affected");
  });

  it("accepts either source of positive evidence within a single record", () => {
    const advisory = { affected: [{ ...listed, ...interval }] };
    expect(matchNpmAdvisory(pkg.name, "1.0.0", advisory)).toBe("confirmed");
    expect(matchNpmAdvisory(pkg.name, "2.0.0", advisory)).toBe("confirmed");
  });

  it("requires an exact ecosystem and scoped package identity", () => {
    const other = { ...listed, package: { ...pkg, ecosystem: "PyPI" } };
    const advisory = { affected: [other, interval] };
    expect(matchNpmAdvisory(pkg.name, "1.0.0", advisory)).toBe("not_affected");
    for (const name of ["widget", "@other/widget", "", "@example/Widget"]) {
      expect(matchNpmAdvisory(name, "2.0.0", advisory)).toBe("unknown");
    }
  });

  it("handles withdrawal before inspecting affected packages", () => {
    const withdrawn = "2026-12-01T12:30:00.123Z";
    expect(matchNpmAdvisory(pkg.name, "1.0.0", { withdrawn, affected: [listed] })).toBe("withdrawn");
    expect(matchNpmAdvisory(pkg.name, null, { withdrawn })).toBe("withdrawn");
    for (const invalid of [null, "", "2026-02-30T00:00:00Z", "yesterday"]) {
      const advisory = { withdrawn: invalid, affected: [listed] };
      expect(matchNpmAdvisory(pkg.name, "1.0.0", advisory)).toBe("unknown");
    }
  });

  it("keeps uncertain versions and incomplete coverage explicit", () => {
    expect(matchNpmAdvisory(pkg.name, "^1", { affected: [listed] })).toBe("potential");
    expect(matchNpmAdvisory(pkg.name, null, { affected: [listed] })).toBe("unknown");
    for (const entry of [null, {}, { package: pkg }, { package: pkg, versions: [] },
      { package: pkg, versions: ["invalid"] }, { ...listed, ranges: "bad" }]) {
      const advisory = { affected: [entry, interval] };
      expect(matchNpmAdvisory(pkg.name, "3.1.0", advisory)).toBe("unknown");
      expect(matchNpmAdvisory(pkg.name, "2.0.0", advisory)).toBe("confirmed");
    }
    for (const advisory of [null, {}, { affected: [] }, { affected: "invalid" }]) {
      expect(matchNpmAdvisory(pkg.name, "1.0.0", advisory)).toBe("unknown");
    }
  });
});
