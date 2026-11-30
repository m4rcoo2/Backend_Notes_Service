/**
 * Intento di sviluppo: verificare che un indirizzo fisso risponda 200 quando il
 * servizio è attivo, senza creare, leggere o modificare note.
 * L'indirizzo `/health` è un'ipotesi della issue #4, isolata nella costante.
 */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const HEALTH_PATH = "/health";
const testDatabaseUrl = "file:./prisma/test-health.db";
const testDatabasePath = resolve("prisma/test-health.db");
const prismaCliPath = resolve("node_modules/prisma/build/index.js");

let app: FastifyInstance;
let prisma: (typeof import("../src/lib/prisma.js"))["prisma"];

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
}, 60_000);

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe(`GET ${HEALTH_PATH}`, () => {
  it("risponde 200 quando il servizio è attivo", async () => {
    const response = await app.inject({ method: "GET", url: HEALTH_PATH });

    expect(response.statusCode).toBe(200);
  });

  it("non crea né modifica note", async () => {
    const before = await prisma.note.count();

    await app.inject({ method: "GET", url: HEALTH_PATH });

    expect(await prisma.note.count()).toBe(before);
  });
});
