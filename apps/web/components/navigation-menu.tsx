// SPDX-License-Identifier: AGPL-3.0-only

"use client";

import { useEffect, useRef, useState } from "react";
import { ExplorationLink } from "./exploration-link";

const navigationItems = [
  { href: "/constellation", label: "Constellation", description: "Relationship graph" },
  { href: "/security", label: "Security", description: "Advisories and version ranges" },
  { href: "/resources", label: "Resources", description: "Schemas and datasets" },
  { href: "/#foundation", label: "Foundation", description: "Project principles" },
];

export function NavigationMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const closeFromOutside = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const closeFromKeyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeFromOutside);
    document.addEventListener("keydown", closeFromKeyboard);
    return () => {
      document.removeEventListener("pointerdown", closeFromOutside);
      document.removeEventListener("keydown", closeFromKeyboard);
    };
  }, [open]);

  return (
    <div className="navigation-menu" ref={containerRef}>
      <button
        aria-controls="primary-navigation-menu"
        aria-expanded={open}
        aria-label="Toggle navigation menu"
        className="menu-toggle"
        onClick={() => setOpen((current) => !current)}
        ref={buttonRef}
        type="button"
      >
        <span aria-hidden="true" className="menu-toggle__glyph">☰</span>
        <span className="menu-toggle__label">Menu</span>
        <span aria-hidden="true" className="menu-toggle__chevron">⌄</span>
      </button>
      {open ? (
        <div className="navigation-menu__panel" id="primary-navigation-menu">
          <p>Explore Templinio</p>
          <ul>
            {navigationItems.map((item) => (
              <li key={item.href}>
                <ExplorationLink href={item.href} onClick={() => setOpen(false)}>
                  <span>{item.label}</span>
                  <small>{item.description}</small>
                </ExplorationLink>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
