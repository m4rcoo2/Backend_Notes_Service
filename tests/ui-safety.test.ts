/**
 * Intento di sviluppo: il testo delle note non deve mai essere interpretato come HTML
 * dalla pagina (XSS), quindi la pagina non deve usare innerHTML o insertAdjacentHTML.
 */
import { describe, expect, it } from "vitest";
import { page } from "../src/ui/page.js";

describe("Interfaccia web: sicurezza", () => {
  it("non inserisce il testo delle note come HTML", () => {
    expect(page).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  });

  it("offre il filtro per tutti gli stati, incluso ARCHIVED", () => {
    expect(page).toContain('value="ARCHIVED"');
  });
});
