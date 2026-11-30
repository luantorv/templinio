// SPDX-License-Identifier: AGPL-3.0-only

import { z } from "zod";

const identifier = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/, "Use a stable lowercase identifier");

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected an ISO 8601 date");
const isoDateTime = z.string().datetime({ offset: true });
const dateStatusSchema = z.enum(["occurred", "scheduled", "estimated", "unknown"]);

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
  dateStatus: dateStatusSchema,
  sourceIds: z.array(identifier).min(1),
});

export const relationshipKindSchema = z.enum(["framework-for", "official-client-for"]);
export const relationshipDirectionSchema = z.enum(["directed", "symmetric"]);

const relationshipStartSchema = z.object({
  date: isoDate.nullable(),
  status: z.enum(["occurred", "estimated", "unknown"]),
});

const relationshipEndSchema = z.object({
  date: isoDate.nullable(),
  status: z.enum(["occurred", "estimated", "ongoing", "unknown"]),
});

export const relationshipValiditySchema = z
  .object({
    start: relationshipStartSchema,
    end: relationshipEndSchema,
  })
  .superRefine((validity, context) => {
    const checkBoundary = (
      boundary: typeof validity.start | typeof validity.end,
      path: "start" | "end",
    ) => {
      const requiresDate = boundary.status === "occurred" || boundary.status === "estimated";
      if (requiresDate === (boundary.date === null)) {
        context.addIssue({
          code: "custom",
          message: `${path} date and status disagree`,
          path: [path],
        });
      }
    };

    checkBoundary(validity.start, "start");
    checkBoundary(validity.end, "end");
    if (validity.start.date && validity.end.date && validity.start.date > validity.end.date) {
      context.addIssue({
        code: "custom",
        message: "Relationship validity cannot end before it starts",
        path: ["end", "date"],
      });
    }
  });

export const relationshipSchema = z.object({
  id: identifier,
  fromTechnologyId: identifier,
  toTechnologyId: identifier,
  kind: relationshipKindSchema,
  direction: relationshipDirectionSchema,
  summary: z.string().min(1),
  validity: relationshipValiditySchema,
  sourceIds: z.array(identifier).min(1),
});

export const historicalEventTypeSchema = z.enum(["fork", "license-change", "milestone"]);

export const relatedEntitySchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
});

export const historicalEventSchema = z.object({
  id: identifier,
  technologyIds: z.array(identifier).min(1),
  type: historicalEventTypeSchema,
  title: z.string().min(1),
  summary: z.string().min(1),
  date: isoDate.nullable(),
  dateStatus: z.enum(["occurred", "estimated", "unknown"]),
  relatedEntities: z.array(relatedEntitySchema),
  sourceIds: z.array(identifier).min(1),
});

export const constellationDatasetSchema = z
  .object({
    schemaVersion: z.literal("0.2.0"),
    generatedAt: isoDateTime,
    sources: z.array(sourceSchema).min(1),
    relationships: z.array(relationshipSchema).min(1),
    historicalEvents: z.array(historicalEventSchema),
  })
  .superRefine((dataset, context) => {
    const sourceIds = new Set(dataset.sources.map(({ id }) => id));
    const relationshipIds = new Set<string>();
    const historicalEventIds = new Set<string>();

    const checkSources = (ids: string[], path: (string | number)[]) => {
      ids.forEach((id, sourceIndex) => {
        if (!sourceIds.has(id)) {
          context.addIssue({
            code: "custom",
            message: `Unknown source id: ${id}`,
            path: [...path, sourceIndex],
          });
        }
      });
    };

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

      checkSources(relationship.sourceIds, ["relationships", index, "sourceIds"]);
    });

    dataset.historicalEvents.forEach((event, index) => {
      if (historicalEventIds.has(event.id)) {
        context.addIssue({
          code: "custom",
          message: `Duplicate historical event id: ${event.id}`,
          path: ["historicalEvents", index, "id"],
        });
      }
      historicalEventIds.add(event.id);

      if ((event.date === null) !== (event.dateStatus === "unknown")) {
        context.addIssue({
          code: "custom",
          message: "Unknown historical event dates must be null and explicit",
          path: ["historicalEvents", index],
        });
      }
      checkSources(event.sourceIds, ["historicalEvents", index, "sourceIds"]);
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

    dataset.historicalEvents.forEach((event, index) => {
      event.technologyIds.forEach((id, technologyIndex) => {
        if (!knownTechnologyIds.has(id)) {
          context.addIssue({
            code: "custom",
            message: `Unknown technology id: ${id}`,
            path: ["historicalEvents", index, "technologyIds", technologyIndex],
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
export type RelationshipDirection = z.infer<typeof relationshipDirectionSchema>;
export type RelationshipValidity = z.infer<typeof relationshipValiditySchema>;
export type Relationship = z.infer<typeof relationshipSchema>;
export type HistoricalEventType = z.infer<typeof historicalEventTypeSchema>;
export type HistoricalEvent = z.infer<typeof historicalEventSchema>;
export type ConstellationDataset = z.infer<typeof constellationDatasetSchema>;
