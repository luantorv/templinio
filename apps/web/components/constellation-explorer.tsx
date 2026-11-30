// SPDX-License-Identifier: AGPL-3.0-only

"use client";

import { useMemo, useState } from "react";
import type { constellationRelationships, constellationTechnologies } from "@/lib/constellation";

type Relationship = (typeof constellationRelationships)[number];
type Technology = (typeof constellationTechnologies)[number];
type RelationshipKind = Relationship["kind"];

const positions: Record<string, { x: number; y: number }> = {
  nodejs: { x: 100, y: 55 },
  python: { x: 100, y: 145 },
  php: { x: 100, y: 235 },
  ruby: { x: 100, y: 325 },
  dotnet: { x: 100, y: 415 },
  go: { x: 100, y: 505 },
  rust: { x: 100, y: 595 },
  django: { x: 100, y: 685 },
  mysql: { x: 695, y: 110 },
  mongodb: { x: 695, y: 365 },
  kubernetes: { x: 695, y: 620 },
};

const kindLabels: Record<RelationshipKind, string> = {
  "framework-for": "Framework for",
  "official-client-for": "Official client for",
};

export function ConstellationExplorer({
  relationships,
  technologies,
}: {
  relationships: Relationship[];
  technologies: Technology[];
}) {
  const [technologyId, setTechnologyId] = useState("all");
  const [kind, setKind] = useState<"all" | RelationshipKind>("all");

  const visibleRelationships = useMemo(
    () =>
      relationships.filter(
        (relationship) =>
          (kind === "all" || relationship.kind === kind) &&
          (technologyId === "all" ||
            relationship.fromTechnologyId === technologyId ||
            relationship.toTechnologyId === technologyId),
      ),
    [kind, relationships, technologyId],
  );
  const visibleIds = new Set(
    visibleRelationships.flatMap(({ fromTechnologyId, toTechnologyId }) => [
      fromTechnologyId,
      toTechnologyId,
    ]),
  );

  return (
    <div className="constellation-explorer">
      <div className="constellation-controls">
        <label>
          <span>Focus technology</span>
          <select value={technologyId} onChange={(event) => setTechnologyId(event.target.value)}>
            <option value="all">All connected technologies</option>
            {technologies.map((technology) => (
              <option key={technology.id} value={technology.id}>{technology.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Relationship type</span>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as "all" | RelationshipKind)}
          >
            <option value="all">All relationship types</option>
            <option value="framework-for">Framework for</option>
            <option value="official-client-for">Official client for</option>
          </select>
        </label>
        <p aria-live="polite">
          {visibleRelationships.length} sourced relationship{visibleRelationships.length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="constellation-map">
        <svg
          viewBox="0 0 820 740"
          role="img"
          aria-labelledby="constellation-map-title constellation-map-description"
        >
          <title id="constellation-map-title">Technology relationship graph</title>
          <desc id="constellation-map-description">
            Directed relationships between technologies in the Atlas catalog. The evidence list
            following the graph contains the same visible relationships and their sources.
          </desc>
          <defs>
            <marker id="constellation-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" />
            </marker>
          </defs>
          <g className="constellation-edges" aria-hidden="true">
            {visibleRelationships.map((relationship) => {
              const from = positions[relationship.fromTechnologyId];
              const to = positions[relationship.toTechnologyId];
              return relationship.kind === "framework-for" ? (
                <path
                  key={relationship.id}
                  className={`constellation-edge constellation-edge--${relationship.kind}`}
                  d={`M ${from.x + 55} ${from.y} C 330 ${from.y}, 330 ${to.y}, ${to.x + 58} ${to.y}`}
                  fill="none"
                  markerEnd="url(#constellation-arrow)"
                />
              ) : (
                <line
                  key={relationship.id}
                  className={`constellation-edge constellation-edge--${relationship.kind}`}
                  x1={from.x + 55}
                  y1={from.y}
                  x2={to.x - 58}
                  y2={to.y}
                  markerEnd="url(#constellation-arrow)"
                />
              );
            })}
          </g>
          <g className="constellation-nodes">
            {technologies.map((technology) => {
              const position = positions[technology.id];
              const active = visibleIds.has(technology.id);
              return (
                <a
                  key={technology.id}
                  href={`/atlas/${technology.id}`}
                  className={active ? "constellation-node" : "constellation-node constellation-node--muted"}
                  aria-label={`${technology.name}: open Atlas lifecycle record`}
                >
                  <rect x={position.x - 55} y={position.y - 24} width="110" height="48" rx="4" />
                  <text x={position.x} y={position.y + 4} textAnchor="middle">{technology.name}</text>
                </a>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="constellation-legend" aria-label="Relationship legend">
        <span><i className="constellation-key constellation-key--framework" />Framework for</span>
        <span><i className="constellation-key constellation-key--client" />Official client for</span>
        <span>Arrows point toward the related platform or language.</span>
      </div>

      <div className="relationship-list" aria-label="Visible relationship evidence">
        {visibleRelationships.map((relationship) => (
          <article key={relationship.id}>
            <p className="technical-label">{kindLabels[relationship.kind]}</p>
            <h3>
              <a href={`/atlas/${relationship.fromTechnology.id}`}>{relationship.fromTechnology.name}</a>
              <span aria-hidden="true"> → </span>
              <a href={`/atlas/${relationship.toTechnology.id}`}>{relationship.toTechnology.name}</a>
            </h3>
            <p>{relationship.summary}</p>
            <p className="relationship-list__sources">
              Evidence: {relationship.sources.map((source, index) => (
                <span key={source.id}>
                  {index > 0 ? ", " : ""}<a href={source.url}>{source.name}</a>
                </span>
              ))}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
