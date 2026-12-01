/**
 * Intento di sviluppo: concentrare accesso dati e regole applicative delle
 * note, mantenendo le route HTTP sottili e facilmente verificabili.
 */
import { type Note, type Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import {
  DEFAULT_PAGE_SIZE,
  type CreateNoteInput,
  type ListNotesFilters,
  type UpdateNoteInput,
} from "../schemas/notes.js";

export class NoteNotFoundError extends Error {
  constructor(id: string) {
    super(`Nota con id ${id} non trovata`);
    this.name = "NoteNotFoundError";
  }
}

export function createNote(input: CreateNoteInput): Promise<Note> {
  return prisma.note.create({ data: input });
}

export interface NotesPage {
  items: Note[];
  total: number;
  page: number;
  pageSize: number;
}

export async function listNotes(filters: ListNotesFilters): Promise<NotesPage> {
  const where: Prisma.NoteWhereInput = {};

  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q } },
      { content: { contains: filters.q } },
    ];
  }
  if (filters.title) where.title = { contains: filters.title };
  if (filters.content) where.content = { contains: filters.content };
  if (filters.context) where.context = filters.context;
  if (filters.type) where.type = filters.type;
  if (filters.priority !== undefined) where.priority = filters.priority;
  if (filters.status) where.status = filters.status;

  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? DEFAULT_PAGE_SIZE;

  // Più recenti prima; `id` rende stabile l'ordine a parità di data.
  const [items, total] = await prisma.$transaction([
    prisma.note.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.note.count({ where }),
  ]);

  return { items, total, page, pageSize };
}

export async function getNoteById(id: string): Promise<Note> {
  const note = await prisma.note.findUnique({ where: { id } });
  if (!note) throw new NoteNotFoundError(id);
  return note;
}

export async function updateNote(id: string, input: UpdateNoteInput): Promise<Note> {
  await getNoteById(id);
  return prisma.note.update({ where: { id }, data: input });
}

export async function deleteNote(id: string): Promise<void> {
  await getNoteById(id);
  await prisma.note.delete({ where: { id } });
}

const CSV_COLUMNS = [
  "id",
  "title",
  "content",
  "author",
  "context",
  "type",
  "priority",
  "status",
  "createdAt",
  "updatedAt",
] as const;

function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function exportNotesCsv(): Promise<string> {
  const notes = await prisma.note.findMany({ orderBy: { createdAt: "asc" } });
  const lines = [
    CSV_COLUMNS.join(","),
    ...notes.map((note) => CSV_COLUMNS.map((column) => escapeCsvValue(note[column])).join(",")),
  ];
  return lines.join("\r\n") + "\r\n";
}
