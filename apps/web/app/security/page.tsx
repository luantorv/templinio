// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { DatasetFreshness } from "@/components/dataset-freshness";
import { ExplorationLink } from "@/components/exploration-link";
import { SecurityExplorer } from "@/components/security-explorer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { advisories, oldestRetrieval, security } from "@/lib/security";
import "./security.css";

export const metadata: Metadata = {
  title: "Security advisories",
  description: "Explore selected Angular advisories and compare npm versions with sourced affected ranges.",
};

export default function SecurityPage() {
  return (
    <div id="top">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />
      <main id="main-content" className="security-page">
        <header className="page-hero">
          <p className="eyebrow">◆ Security / npm</p>
          <h1>Security advisories</h1>
          <p>Compare a version of <strong>{security.packageName}</strong> with {advisories.length} selected
            advisories from the GitHub Advisory Database. Coverage is partial, even for Angular.</p>
          <div className="page-hero__meta">
            <span>GitHub-reviewed sample</span>
            <span>Oldest retrieval · {oldestRetrieval.slice(0, 10)}</span>
            <ExplorationLink href={`/atlas/${security.technologyId}#security-coverage`}>Angular in Atlas →</ExplorationLink>
            <a href="/security/advisories.json">Download JSON ↓</a>
          </div>
          <DatasetFreshness generatedAt={oldestRetrieval} />
        </header>
        <SecurityExplorer records={advisories} name={security.packageName} />
        <aside className="security-credit">
          <a href="https://github.com/advisories">GitHub Advisory Database</a> via OSV.dev ·{" "}
          <a href={advisories[0].source.licenseUrl}>CC BY 4.0</a>. {advisories[0].source.changes}
          {" "}Severity labels come from GitHub. Follow each record for vectors, retrieval dates and sources.
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}
