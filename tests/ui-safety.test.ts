/**
 * Intento di sviluppo: il testo delle note non deve mai finire nel DOM come HTML
 * (XSS) e l'interfaccia deve coprire modifica del testo e stato ARCHIVED.
 */
import { describe, expect, it } from "vitest";
import { page } from "../src/ui/page.js";

describe("Interfaccia web: sicurezza e copertura", () => {
  it("non usa innerHTML/outerHTML/insertAdjacentHTML/document.write", () => {
    expect(page).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  });

  it("offre lo stato ARCHIVED e la modifica del testo", () => {
    expect(page).toContain("ARCHIVED");
    expect(page).toMatch(/"PATCH", "\/notes\/" \+ n\.id, \{ title/);
  });
});
