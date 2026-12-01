/**
 * Intento di sviluppo (issue #18): la pagina web e il README devono dire
 * che le note archiviate non sono nell'elenco di default.
 */
import { readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let app: FastifyInstance;
let html = "";

beforeAll(async () => {
  process.env.DATABASE_URL = "file:./prisma/test-ui.db";
  const { buildApp } = await import("../src/app.js");
  app = buildApp();
  html = (await app.inject({ method: "GET", url: "/" })).body;
});

afterAll(async () => {
  if (app) await app.close();
});

describe("Note archiviate: pagina web e README", () => {
  it("il filtro stato della pagina non promette 'Tutti gli stati' se esclude le archiviate", () => {
    expect(html).not.toContain("Tutti gli stati");
    expect(html).toContain('value="ARCHIVED"');
  });

  it("il README documenta che le archiviate sono escluse di default", () => {
    const readme = readFileSync("README.md", "utf8");
    expect(readme).toMatch(/ARCHIVED[^\n]*(esclus|non (sono )?(inclus|mostrat))|(esclus|non (sono )?(inclus|mostrat))[^\n]*ARCHIVED/i);
  });
});
