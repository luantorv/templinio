// SPDX-License-Identifier: AGPL-3.0-only

import fixture from "../../../data/fixtures/templinio.fixture.json";
import canonicalJsonSchema from "../../../data/schemas/templinio.schema.json";
import publicJsonSchema from "../../../apps/web/public/schemas/templinio.schema.json";
import catalogFixture from "../../../apps/web/public/datasets/catalog.json";
import constellationFixture from "../../../data/constellation.json";
import publicConstellationFixture from "../../../apps/web/public/relationships/constellation.json";
import canonicalConstellationSchema from "../../../data/schemas/constellation.schema.json";
import publicConstellationSchema from "../../../apps/web/public/schemas/constellation.schema.json";
import { describe, expect, it } from "vitest";
import {
  constellationDatasetSchemaFor,
  templinioDatasetSchema,
} from "../src/index";

describe("templinioDatasetSchema", () => {
  it("accepts the foundation fixture", () => {
    expect(templinioDatasetSchema.parse(fixture)).toEqual(fixture);
  });

  it("rejects dangling source references", () => {
    const invalid = structuredClone(fixture);
    invalid.technologies[0].sourceIds = ["missing-source"];

    expect(() => templinioDatasetSchema.parse(invalid)).toThrow(/Unknown source id/);
  });

  it("deploys the canonical JSON Schema without drift", () => {
    expect(publicJsonSchema).toEqual(canonicalJsonSchema);
  });

  it("accepts sourced Constellation relationships into known Atlas technologies", () => {
    const technologyIds = catalogFixture.technologies.map(({ id }) => id);

    expect(constellationDatasetSchemaFor(technologyIds).parse(constellationFixture)).toEqual(
      constellationFixture,
    );
  });

  it("rejects Constellation relationships to unknown technologies", () => {
    const invalid = structuredClone(constellationFixture);
    invalid.relationships[0].toTechnologyId = "missing-technology";

    expect(() =>
      constellationDatasetSchemaFor(catalogFixture.technologies.map(({ id }) => id)).parse(invalid),
    ).toThrow(/Unknown technology id/);
  });

  it("deploys the canonical Constellation JSON Schema without drift", () => {
    expect(publicConstellationSchema).toEqual(canonicalConstellationSchema);
  });

  it("deploys the curated Constellation dataset without drift", () => {
    expect(publicConstellationFixture).toEqual(constellationFixture);
  });
});
