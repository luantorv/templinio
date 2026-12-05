// SPDX-License-Identifier: AGPL-3.0-only

import { BrandMark } from "./brand-mark";
import { NavigationMenu } from "./navigation-menu";
import { ThemeToggle } from "./theme-toggle";
import { ExplorationLink } from "./exploration-link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <a className="brand" href="/" aria-label="Templinio home">
        <BrandMark />
        <span className="brand__name">Templinio</span>
        <span className="brand__version">v0.2</span>
      </a>
      <nav aria-label="Primary navigation" className="site-nav">
        <ExplorationLink href="/atlas">Atlas</ExplorationLink>
        <NavigationMenu />
        <ThemeToggle />
      </nav>
    </header>
  );
}
