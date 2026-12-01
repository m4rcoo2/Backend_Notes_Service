/**
 * Intento di sviluppo: verificare il filtro `author` di GET /notes (issue #14),
 * da solo e combinato con gli altri filtri, e il rifiuto di un autore vuoto.
 */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const testDatabaseUrl = "file:./prisma/test-author-filter.db";
const testDatabasePath = resolve("prisma/test-author-filter.db");
const prismaCliPath = resolve("node_modules/prisma/build/index.js");

let app: FastifyInstance;
let prisma: (typeof import("../src/lib/prisma.js"))["prisma"];

const baseNote = {
  title: "Accesso portale cliente",
  content: "Il cliente segnala un errore di login.",
  author: "Mario Rossi",
  context: "Acme S.r.l.",
  type: "ISSUE",
  priority: 4,
  status: "OPEN",
};

async function createNote(overrides: Record<string, unknown> = {}) {
  const response = await app.inject({
    method: "POST",
    url: "/notes",
    payload: { ...baseNote, ...overrides },
  });
  expect(response.statusCode).toBe(201);
  return response.json() as { id: string; author: string; context: string };
}

async function list(query: string) {
  return app.inject({ method: "GET", url: `/notes${query}` });
}

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl;
  new Database(testDatabasePath).close();
  execFileSync(process.execPath, [prismaCliPath, "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
    stdio: "pipe",
  });
  ({ prisma } = await import("../src/lib/prisma.js"));
  const { buildApp } = await import("../src/app.js");
  app = buildApp();
});

beforeEach(async () => {
  await prisma.note.deleteMany();
});

afterAll(async () => {
  if (app) await app.close();
  if (prisma) await prisma.$disconnect();
});

describe("GET /notes?author=", () => {
  it("returns only the notes written by the given author", async () => {
    const lucia1 = await createNote({ author: "Lucia Bianchi", title: "Nota uno" });
    const lucia2 = await createNote({ author: "Lucia Bianchi", title: "Nota due" });
    await createNote({ author: "Mario Rossi" });

    const response = await list("?author=Lucia%20Bianchi");

    expect(response.statusCode).toBe(200);
    const ids = (response.json() as { id: string }[]).map((n) => n.id).sort();
    expect(ids).toEqual([lucia1.id, lucia2.id].sort());
  });

  it("returns an empty list when the author has no notes", async () => {
    await createNote({ author: "Mario Rossi" });

    const response = await list("?author=Nessuno");

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  it("combines author with the other filters using AND", async () => {
    const match = await createNote({ author: "Lucia Bianchi", context: "Acme S.r.l.", status: "OPEN" });
    await createNote({ author: "Lucia Bianchi", context: "Globex S.p.A.", status: "OPEN" });
    await createNote({ author: "Lucia Bianchi", context: "Acme S.r.l.", status: "CLOSED" });
    await createNote({ author: "Mario Rossi", context: "Acme S.r.l.", status: "OPEN" });

    const response = await list("?author=Lucia%20Bianchi&context=Acme%20S.r.l.&status=OPEN");

    expect(response.statusCode).toBe(200);
    expect((response.json() as { id: string }[]).map((n) => n.id)).toEqual([match.id]);
  });

  it("trims surrounding spaces in the author value", async () => {
    const note = await createNote({ author: "Lucia Bianchi" });

    const response = await list("?author=%20Lucia%20Bianchi%20");

    expect(response.statusCode).toBe(200);
    expect((response.json() as { id: string }[]).map((n) => n.id)).toEqual([note.id]);
  });

  it("rejects an empty or blank author with VALIDATION_ERROR on field author", async () => {
    for (const query of ["?author=", "?author=%20%20"]) {
      const response = await list(query);
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        error: "VALIDATION_ERROR",
        issues: [{ field: "author", message: "deve essere una stringa non vuota" }],
      });
    }
  });
});

describe("README", () => {
  it("documents the author filter in the filters table", async () => {
    const { readFileSync } = await import("node:fs");
    const readme = readFileSync(resolve("README.md"), "utf8");
    const section = readme.slice(readme.indexOf("### Ricerca e filtri"), readme.indexOf("### Errori"));
    expect(section).toMatch(/\|\s*`author`\s*\|/);
  });
});
