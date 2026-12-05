// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { ConstellationExplorer } from "@/components/constellation-explorer";
import { DatasetFreshness } from "@/components/dataset-freshness";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { dataset } from "@/lib/catalog";
import {
  constellation,
  constellationHistoricalEvents,
  constellationRelationships,
  constellationTechnologies,
} from "@/lib/constellation";

export const metadata: Metadata = {
  title: "Constellation",
  description: "Explore source-backed conceptual relationships between Atlas technologies.",
};

export default function ConstellationPage() {
  return (
    <div id="top">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />

      <main id="main-content">
        <header className="page-hero">
          <p className="eyebrow"><span aria-hidden="true">◆</span> Constellation / Relationships</p>
          <h1>Trace the lines between technologies.</h1>
          <p>
            Explore documented framework and client relationships without turning them into claims
            about transitive dependencies, compatibility, or security impact.
          </p>
          <div className="page-hero__meta">
            <span>{constellationRelationships.length} relationships</span>
            <span>{constellationTechnologies.length} connected technologies</span>
            <span>{constellation.sources.length} first-party sources</span>
            <span>{constellationHistoricalEvents.length} historical events</span>
            <span>Snapshot <time dateTime={constellation.generatedAt}>{constellation.generatedAt.slice(0, 10)}</time></span>
          </div>
          <DatasetFreshness generatedAt={constellation.generatedAt} />
        </header>

        <section className="section constellation-section" aria-labelledby="graph-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Map / Curated evidence</p>
              <h2 id="graph-title">Relationship graph</h2>
            </div>
            <p>
              Filter the graph by technology or relationship type. Every visible edge has a
              readable evidence record below the map.
            </p>
          </div>
          <ConstellationExplorer
            relationships={constellationRelationships}
            technologies={dataset.technologies}
            historicalEvents={constellationHistoricalEvents}
          />
        </section>

        <section className="section limitations" aria-labelledby="constellation-limits-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Limits / Interpret carefully</p>
              <h2 id="constellation-limits-title">An edge is a sourced claim, not a guarantee.</h2>
            </div>
            <p>
              The graph is deliberately incomplete and records only the narrow meaning described
              by each relationship and its cited source.
            </p>
          </div>
          <div className="limitations__grid">
            <article><span>01</span><h3>No edge does not mean incompatible</h3><p>It means only that this curated snapshot has no relationship claim for that pair.</p></article>
            <article><span>02</span><h3>Edges do not compose</h3><p>Two connected claims do not establish a third transitive dependency or support statement.</p></article>
            <article><span>03</span><h3>Versions still matter</h3><p>A product-level relationship says nothing about every release-cycle combination.</p></article>
            <article><span>04</span><h3>Sources remain authoritative</h3><p>Verify consequential choices against the linked first-party documentation.</p></article>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
