// SPDX-License-Identifier: AGPL-3.0-only

import { z } from "zod";

const identifier = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/, "Use a stable lowercase identifier");

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected an ISO 8601 date");
const isoDateTime = z.string().datetime({ offset: true });

export const sourceSchema = z.object({
  id: identifier,
  name: z.string().min(1),
  url: z.string().url(),
  retrievedAt: isoDateTime,
  license: z.string().min(1),
  licenseUrl: z.string().url(),
});

export const technologySchema = z.object({
  id: identifier,
  name: z.string().min(1),
  description: z.string().min(1),
  category: z.enum(["runtime", "language", "framework", "database", "operating-system", "tool"]),
  releasePolicyUrl: z.string().url().nullable(),
  supportPolicy: z.object({
    activeSupportLabel: z.string().min(1).nullable(),
    eolLabel: z.string().min(1),
    extendedSupportLabel: z.string().min(1).nullable(),
  }),
  aliases: z.array(z.string().min(1)).default([]),
  sourceIds: z.array(identifier).min(1),
});

export const releaseCycleSchema = z.object({
  id: identifier,
  technologyId: identifier,
  name: z.string().min(1),
  releaseDate: isoDate.nullable(),
  ltsStartDate: isoDate.nullable(),
  activeSupportEndDate: isoDate.nullable(),
  activeSupportStatus: z.enum(["active", "ended", "not-applicable", "unknown"]),
  eolDate: isoDate.nullable(),
  extendedSupportEndDate: isoDate.nullable(),
  extendedSupportStatus: z.enum(["active", "ended", "not-applicable", "unknown"]),
  isLts: z.boolean().nullable(),
  isMaintained: z.boolean().nullable(),
  status: z.enum(["active", "end-of-life", "scheduled", "unknown"]),
  sourceIds: z.array(identifier).min(1),
});

export const eventSchema = z.object({
  id: identifier,
  technologyId: identifier,
  releaseCycleId: identifier.nullable(),
  type: z.enum([
    "release",
    "lts-start",
    "active-support-end",
    "end-of-life",
    "extended-support-end",
    "milestone",
  ]),
  title: z.string().min(1),
  date: isoDate.nullable(),
  dateStatus: z.enum(["occurred", "scheduled", "estimated", "unknown"]),
  sourceIds: z.array(identifier).min(1),
});

export const relationshipKindSchema = z.enum(["framework-for", "official-client-for"]);

export const relationshipSchema = z.object({
  id: identifier,
  fromTechnologyId: identifier,
  toTechnologyId: identifier,
  kind: relationshipKindSchema,
  summary: z.string().min(1),
  sourceIds: z.array(identifier).min(1),
});

export const constellationDatasetSchema = z
  .object({
    schemaVersion: z.literal("0.1.0"),
    generatedAt: isoDateTime,
    sources: z.array(sourceSchema).min(1),
    relationships: z.array(relationshipSchema).min(1),
  })
  .superRefine((dataset, context) => {
    const sourceIds = new Set(dataset.sources.map(({ id }) => id));
    const relationshipIds = new Set<string>();

    dataset.relationships.forEach((relationship, index) => {
      if (relationshipIds.has(relationship.id)) {
        context.addIssue({
          code: "custom",
          message: `Duplicate relationship id: ${relationship.id}`,
          path: ["relationships", index, "id"],
        });
      }
      relationshipIds.add(relationship.id);

      if (relationship.fromTechnologyId === relationship.toTechnologyId) {
        context.addIssue({
          code: "custom",
          message: "A relationship must connect two different technologies",
          path: ["relationships", index],
        });
      }

      relationship.sourceIds.forEach((id, sourceIndex) => {
        if (!sourceIds.has(id)) {
          context.addIssue({
            code: "custom",
            message: `Unknown source id: ${id}`,
            path: ["relationships", index, "sourceIds", sourceIndex],
          });
        }
      });
    });
  });

export function constellationDatasetSchemaFor(technologyIds: Iterable<string>) {
  const knownTechnologyIds = new Set(technologyIds);

  return constellationDatasetSchema.superRefine((dataset, context) => {
    dataset.relationships.forEach((relationship, index) => {
      (["fromTechnologyId", "toTechnologyId"] as const).forEach((field) => {
        const id = relationship[field];
        if (!knownTechnologyIds.has(id)) {
          context.addIssue({
            code: "custom",
            message: `Unknown technology id: ${id}`,
            path: ["relationships", index, field],
          });
        }
      });
    });
  });
}

export const templinioDatasetSchema = z
  .object({
    schemaVersion: z.literal("0.2.0"),
    generatedAt: isoDateTime,
    sources: z.array(sourceSchema).min(1),
    technologies: z.array(technologySchema).min(1),
    releaseCycles: z.array(releaseCycleSchema),
    events: z.array(eventSchema),
  })
  .superRefine((dataset, context) => {
    const sourceIds = new Set(dataset.sources.map(({ id }) => id));
    const technologyIds = new Set(dataset.technologies.map(({ id }) => id));
    const cycleIds = new Set(dataset.releaseCycles.map(({ id }) => id));

    const checkSources = (ids: string[], path: (string | number)[]) => {
      ids.forEach((id, index) => {
        if (!sourceIds.has(id)) {
          context.addIssue({
            code: "custom",
            message: `Unknown source id: ${id}`,
            path: [...path, index],
          });
        }
      });
    };

    dataset.technologies.forEach((technology, index) =>
      checkSources(technology.sourceIds, ["technologies", index, "sourceIds"]),
    );

    dataset.releaseCycles.forEach((cycle, index) => {
      if (!technologyIds.has(cycle.technologyId)) {
        context.addIssue({
          code: "custom",
          message: `Unknown technology id: ${cycle.technologyId}`,
          path: ["releaseCycles", index, "technologyId"],
        });
      }
      checkSources(cycle.sourceIds, ["releaseCycles", index, "sourceIds"]);
    });

    dataset.events.forEach((event, index) => {
      if (!technologyIds.has(event.technologyId)) {
        context.addIssue({
          code: "custom",
          message: `Unknown technology id: ${event.technologyId}`,
          path: ["events", index, "technologyId"],
        });
      }
      if (event.releaseCycleId && !cycleIds.has(event.releaseCycleId)) {
        context.addIssue({
          code: "custom",
          message: `Unknown release cycle id: ${event.releaseCycleId}`,
          path: ["events", index, "releaseCycleId"],
        });
      }
      checkSources(event.sourceIds, ["events", index, "sourceIds"]);
    });
  });

export type Source = z.infer<typeof sourceSchema>;
export type Technology = z.infer<typeof technologySchema>;
export type ReleaseCycle = z.infer<typeof releaseCycleSchema>;
export type Event = z.infer<typeof eventSchema>;
export type TemplinioDataset = z.infer<typeof templinioDatasetSchema>;
export type RelationshipKind = z.infer<typeof relationshipKindSchema>;
export type Relationship = z.infer<typeof relationshipSchema>;
export type ConstellationDataset = z.infer<typeof constellationDatasetSchema>;
