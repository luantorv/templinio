// SPDX-License-Identifier: AGPL-3.0-only

import { constellationDatasetSchemaFor } from "@templinio/schema";
import snapshot from "../public/relationships/constellation.json";
import { dataset } from "./catalog";

export const relationshipKindLabels = {
  "framework-for": "Framework for",
  "official-client-for": "Official client for",
} as const;

export const historicalEventTypeLabels = {
  fork: "Fork",
  "license-change": "License change",
  milestone: "Milestone",
} as const;

export const constellation = constellationDatasetSchemaFor(
  dataset.technologies.map(({ id }) => id),
).parse(snapshot);

const technologyById = new Map(dataset.technologies.map((technology) => [technology.id, technology]));
const sourceById = new Map(constellation.sources.map((source) => [source.id, source]));

export const constellationRelationships = constellation.relationships.map((relationship) => ({
  ...relationship,
  kindLabel: relationshipKindLabels[relationship.kind],
  fromTechnology: technologyById.get(relationship.fromTechnologyId)!,
  toTechnology: technologyById.get(relationship.toTechnologyId)!,
  sources: relationship.sourceIds.map((sourceId) => sourceById.get(sourceId)!),
}));

export const constellationHistoricalEvents = constellation.historicalEvents.map((event) => ({
  ...event,
  typeLabel: historicalEventTypeLabels[event.type],
  technologies: event.technologyIds.map((technologyId) => technologyById.get(technologyId)!),
  sources: event.sourceIds.map((sourceId) => sourceById.get(sourceId)!),
}));

const connectedTechnologyIds = new Set(
  constellation.relationships.flatMap(({ fromTechnologyId, toTechnologyId }) => [
    fromTechnologyId,
    toTechnologyId,
  ]),
);

export const constellationTechnologies = dataset.technologies.filter(({ id }) =>
  connectedTechnologyIds.has(id),
);

export function getTechnologyRelationships(technologyId: string) {
  return constellationRelationships.filter(
    ({ fromTechnologyId, toTechnologyId }) =>
      fromTechnologyId === technologyId || toTechnologyId === technologyId,
  );
}

export function getTechnologyHistoricalEvents(technologyId: string) {
  return constellationHistoricalEvents.filter(({ technologyIds }) =>
    technologyIds.includes(technologyId),
  );
}
