/**
 * Intento di sviluppo: verificare che l'interfaccia web (issue #2) sia servita dallo
 * stesso server, usi solo le API esistenti e sia utilizzabile da telefono senza build.
 */
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let app: FastifyInstance;
let html = "";
let response: { statusCode: number; headers: Record<string, unknown> };

beforeAll(async () => {
  process.env.DATABASE_URL = "file:./prisma/test-ui.db";
  const { buildApp } = await import("../src/app.js");
  app = buildApp();
  const res = await app.inject({ method: "GET", url: "/" });
  response = res;
  html = res.body;
});

afterAll(async () => {
  if (app) await app.close();
});

describe("Interfaccia web", () => {
  it("GET / risponde 200 con una pagina HTML", () => {
    expect(response.statusCode).toBe(200);
    expect(String(response.headers["content-type"])).toContain("text/html");
  });

  it("è usabile da telefono (viewport mobile)", () => {
    expect(html).toMatch(/<meta[^>]+name=["']viewport["'][^>]*width=device-width/i);
  });

  it("permette di cercare e filtrare le note (GET /notes)", () => {
    expect(html).toContain("/notes");
    expect(html).toMatch(/type=["']search["']|name=["']q["']/i);
  });

  it("permette di sfogliare le note a pagine", () => {
    expect(html).toContain("page");
    expect(html).toContain("pageSize");
    expect(html).toMatch(/aria-label=["']Paginazione note["']/);
    expect(html).toContain("Precedenti");
    expect(html).toContain("Successive");
  });

  it("ripristina pagina e pulsanti se il caricamento fallisce", () => {
    expect(html).toContain("prevPage");
    expect(html).toMatch(/if\(!ok\)\{page=prevPage;renderPager\(\);\}/);
  });

  it("permette di creare, modificare, cambiare stato ed eliminare (POST/PATCH/DELETE)", () => {
    expect(html).toMatch(/POST/);
    expect(html).toMatch(/PATCH|PUT/);
    expect(html).toMatch(/DELETE/);
  });

  it("non richiede dipendenze esterne (nessuno script o stile da CDN)", () => {
    expect(html).toMatch(/<html/i);
    expect(html).not.toMatch(/<(script|link)[^>]+(src|href)=["']https?:\/\//i);
  });
});
