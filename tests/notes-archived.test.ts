/**
 * Intento di sviluppo (issue #18): l'elenco di default non mostra le note
 * ARCHIVED; restano raggiungibili con status=ARCHIVED e per id.
 */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const testDatabaseUrl = "file:./prisma/test-archived.db";
const testDatabasePath = resolve("prisma/test-archived.db");
const prismaCliPath = resolve("node_modules/prisma/build/index.js");

let app: FastifyInstance;
let prisma: (typeof import("../src/lib/prisma.js"))["prisma"];

const validNote = {
  title: "Nota",
  content: "Contenuto da cercare",
  author: "Mario Rossi",
  context: "Acme S.r.l.",
  type: "ISSUE",
  status: "OPEN",
};

async function createNote(overrides: Record<string, unknown> = {}) {
  const response = await app.inject({ method: "POST", url: "/notes", payload: { ...validNote, ...overrides } });
  expect(response.statusCode).toBe(201);
  return response.json() as { id: string; status: string };
}

async function listStatuses(query = "") {
  const response = await app.inject({ method: "GET", url: `/notes${query}` });
  expect(response.statusCode).toBe(200);
  return (response.json() as { status: string }[]).map((n) => n.status).sort();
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

describe("Note archiviate nell'elenco", () => {
  it("GET /notes senza filtri esclude le note ARCHIVED", async () => {
    await createNote({ status: "OPEN" });
    await createNote({ status: "CLOSED" });
    await createNote({ status: "ARCHIVED" });
    expect(await listStatuses()).toEqual(["CLOSED", "OPEN"]);
  });

  it("GET /notes?status=ARCHIVED restituisce le note archiviate", async () => {
    await createNote({ status: "OPEN" });
    await createNote({ status: "ARCHIVED" });
    expect(await listStatuses("?status=ARCHIVED")).toEqual(["ARCHIVED"]);
  });

  it("l'esclusione vale anche con altri filtri (q, context)", async () => {
    await createNote({ status: "ARCHIVED" });
    await createNote({ status: "OPEN" });
    expect(await listStatuses("?q=cercare&context=Acme%20S.r.l.")).toEqual(["OPEN"]);
  });

  it("i filtri su altri stati non cambiano", async () => {
    await createNote({ status: "OPEN" });
    await createNote({ status: "IN_PROGRESS" });
    await createNote({ status: "ARCHIVED" });
    expect(await listStatuses("?status=IN_PROGRESS")).toEqual(["IN_PROGRESS"]);
  });

  it("una nota archiviata resta raggiungibile per id", async () => {
    const note = await createNote({ status: "ARCHIVED" });
    const response = await app.inject({ method: "GET", url: `/notes/${note.id}` });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ id: note.id, status: "ARCHIVED" });
  });

  it("archiviare una nota con PATCH la toglie dall'elenco di default", async () => {
    const note = await createNote({ status: "OPEN" });
    await app.inject({ method: "PATCH", url: `/notes/${note.id}`, payload: { status: "ARCHIVED" } });
    expect(await listStatuses()).toEqual([]);
    expect(await listStatuses("?status=ARCHIVED")).toEqual(["ARCHIVED"]);
  });
});
