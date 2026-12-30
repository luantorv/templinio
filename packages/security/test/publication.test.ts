// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { z } from "zod";
import canonical from "../../../data/schemas/security.schema.json";
import published from "../../../apps/web/public/schemas/security.schema.json";
import snapshot from "../../../apps/web/public/security/advisories.json";
import { securityJsonSchema, securitySnapshotSchema } from "../src/snapshot";

describe("Security public data contract", () => {
  it("keeps both schema copies aligned with the Zod output including ranges and aliases", () => {
    const generated = securityJsonSchema();
    expect(canonical).toEqual(generated);
    expect(published).toEqual(canonical);
    const contract = z.fromJSONSchema(generated);
    expect(contract.parse(snapshot)).toEqual(snapshot);
    const broken = structuredClone(snapshot);
    Reflect.deleteProperty(broken.records[0].advisory.affected[0].ranges[0], "events");
    expect(contract.safeParse(broken).success).toBe(false);
  });

  it("rejects duplicate identities, foreign packages and altered source links", () => {
    const duplicate = structuredClone(snapshot);
    duplicate.records[1] = duplicate.records[0];
    expect(securitySnapshotSchema.safeParse(duplicate).success).toBe(false);
    const foreign = structuredClone(snapshot);
    foreign.records[0].advisory.affected[0].package.name = "@other/package";
    expect(securitySnapshotSchema.safeParse(foreign).success).toBe(false);
    const redirected = structuredClone(snapshot);
    redirected.records[0].source.url = "https://example.org/";
    expect(securitySnapshotSchema.safeParse(redirected).success).toBe(false);
  });
});
