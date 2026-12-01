/**
 * Intento di sviluppo (issue #3): verificare l'export CSV di tutte le note
 * via GET /notes/export, con un database SQLite di test dedicato.
 */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const testDatabaseUrl = "file:./prisma/test-export.db";
const testDatabasePath = resolve("prisma/test-export.db");
const prismaCliPath = resolve("node_modules/prisma/build/index.js");

let app: FastifyInstance;
let prisma: (typeof import("../src/lib/prisma.js"))["prisma"];

const validNote = {
  title: "Accesso portale cliente",
  content: "Il cliente segnala un errore di login.",
  author: "Mario Rossi",
  context: "Acme S.r.l.",
  type: "ISSUE",
  priority: 4,
  status: "OPEN",
};

const noteFields = [
  "id", "title", "content", "author", "context",
  "type", "priority", "status", "createdAt", "updatedAt",
];

async function createNote(overrides: Record<string, unknown> = {}) {
  const response = await app.inject({
    method: "POST",
    url: "/notes",
    payload: { ...validNote, ...overrides },
  });
  expect(response.statusCode).toBe(201);
  return response.json() as Record<string, unknown>;
}

/** Parser CSV minimo (RFC 4180): virgola, campi tra virgolette, "" come escape. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\r" || c === "\n") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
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

describe("GET /notes/export", () => {
  it("restituisce un download CSV", async () => {
    await createNote();
    const response = await app.inject({ method: "GET", url: "/notes/export" });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toMatch(/^text\/csv/);
    expect(response.headers["content-disposition"]).toMatch(/^attachment;.*\.csv/);
  });

  it("scrive in prima riga l'intestazione con tutti i campi di Note, separati da virgola", async () => {
    const response = await app.inject({ method: "GET", url: "/notes/export" });

    expect(response.statusCode).toBe(200);
    const [header] = parseCsv(response.body.replace(/^﻿/, ""));
    expect([...header].sort()).toEqual([...noteFields].sort());
  });

  it("esporta tutte le note senza filtri, una riga per nota con i valori dei campi", async () => {
    const a = await createNote({ title: "Prima", context: "Acme" });
    const b = await createNote({ title: "Seconda", context: "Beta", type: "TASK", priority: undefined, status: "CLOSED" });
    await createNote({ title: "Terza", context: "Gamma" });

    const response = await app.inject({ method: "GET", url: "/notes/export" });

    const [header, ...rows] = parseCsv(response.body.replace(/^﻿/, ""));
    expect(rows).toHaveLength(3);
    const records = rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
    const recA = records.find((r) => r.id === a.id)!;
    const recB = records.find((r) => r.id === b.id)!;
    for (const f of ["title", "content", "author", "context", "type", "status", "createdAt", "updatedAt"]) {
      expect(recA[f]).toBe(String(a[f]));
    }
    expect(recA.priority).toBe("4");
    expect(recB.type).toBe("TASK");
    expect(recB.status).toBe("CLOSED");
    expect(recB.priority).toBe("");
  });

  it("con nessuna nota restituisce solo l'intestazione", async () => {
    const response = await app.inject({ method: "GET", url: "/notes/export" });

    expect(response.statusCode).toBe(200);
    expect(parseCsv(response.body.replace(/^﻿/, ""))).toHaveLength(1);
  });

  it("protegge virgole, virgolette e a capo nei testi (il CSV resta una riga per nota)", async () => {
    const content = 'Riga 1, con virgola\nRiga 2 con "virgolette"';
    await createNote({ title: "Titolo, con virgola", content });

    const response = await app.inject({ method: "GET", url: "/notes/export" });

    const [header, ...rows] = parseCsv(response.body.replace(/^﻿/, ""));
    expect(rows).toHaveLength(1);
    expect(rows[0][header.indexOf("title")]).toBe("Titolo, con virgola");
    expect(rows[0][header.indexOf("content")]).toBe(content);
  });

  it("l'export include anche le archiviate", async () => {
    await createNote({ title: "Aperta" });
    await createNote({ title: "Archiviata", status: "ARCHIVED" });

    const response = await app.inject({ method: "GET", url: "/notes/export" });
    const rows = parseCsv(response.body).slice(1).filter((r) => r.length > 1);
    expect(rows.map((r) => r[1]).sort()).toEqual(["Aperta", "Archiviata"]);
  });
});
