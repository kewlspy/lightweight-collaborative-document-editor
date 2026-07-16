import { z } from "zod";

export const MAX_TITLE_LENGTH = 120;
/** ~1MB of HTML. Guards against a runaway paste filling the row. */
export const MAX_CONTENT_BYTES = 1_000_000;

/**
 * Titles are trimmed before validation so "   " is rejected as empty rather
 * than stored as whitespace.
 */
export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title cannot be empty.")
  .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`);

export const contentSchema = z
  .string()
  .max(MAX_CONTENT_BYTES, "Document is too large to save.");

export const createDocumentSchema = z.object({
  title: titleSchema,
  content: contentSchema.optional(),
});

/**
 * PATCH is used for both rename and autosave, so both fields are optional —
 * but sending neither is a client bug worth rejecting rather than silently
 * treating as a no-op success.
 */
export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: contentSchema.optional(),
  })
  .refine((data) => data.title !== undefined || data.content !== undefined, {
    message: "Provide at least one of `title` or `content`.",
  });

export const createShareSchema = z.object({
  userId: z.string().min(1, "Pick a user to share with."),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
