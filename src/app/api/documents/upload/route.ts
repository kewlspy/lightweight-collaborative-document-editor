import { NextResponse } from "next/server";
import { marked } from "marked";

import { apiError, requireApiUser } from "@/lib/api";
import { sanitizeDocumentHtml } from "@/lib/content";
import { prisma } from "@/lib/db";
import { MAX_TITLE_LENGTH } from "@/lib/validation";

/**
 * POST /api/documents/upload — turn a .txt or .md file into a new document.
 *
 * Scope is deliberately limited to plain text and Markdown; .docx is not
 * supported (see README/ARCHITECTURE). The client checks the extension too,
 * but that's for fast feedback only — this is the check that counts.
 */

const MAX_BYTES = 1_000_000;
const ALLOWED_EXTENSIONS = [".txt", ".md"];

/** Escapes text so a .txt upload can never inject markup. */
function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Plain text: blank lines separate paragraphs, single newlines become <br>. */
function textToHtml(text: string): string {
  const paragraphs = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return "";

  return paragraphs
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function titleFromFilename(filename: string): string {
  const base = filename.replace(/\.[^./\\]+$/, "").replace(/[_-]+/g, " ").trim();
  const cleaned = base.length > 0 ? base : "Untitled document";
  return cleaned.slice(0, MAX_TITLE_LENGTH);
}

export async function POST(request: Request) {
  const { user, response } = await requireApiUser();
  if (response) return response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError(400, "Expected a multipart form upload.");
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return apiError(400, "No file was uploaded.");
  }

  const name = file.name.toLowerCase();
  const extension = ALLOWED_EXTENSIONS.find((ext) => name.endsWith(ext));
  if (!extension) {
    return apiError(400, "Only .txt and .md files are supported.");
  }
  if (file.size === 0) {
    return apiError(400, "That file is empty.");
  }
  if (file.size > MAX_BYTES) {
    return apiError(413, "File is too large (1MB max).");
  }

  const raw = await file.text();

  // marked output is still sanitized: Markdown permits raw inline HTML, so
  // parsing alone would happily carry a <script> straight through.
  const html =
    extension === ".md" ? await marked.parse(raw, { async: true }) : textToHtml(raw);

  const document = await prisma.document.create({
    data: {
      title: titleFromFilename(file.name),
      content: sanitizeDocumentHtml(html),
      ownerId: user.id,
    },
    select: { id: true, title: true, updatedAt: true },
  });

  return NextResponse.json(document, { status: 201 });
}
