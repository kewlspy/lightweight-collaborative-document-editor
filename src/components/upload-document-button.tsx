"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/** Kept in sync with the server-side check in /api/documents/upload. */
const ACCEPTED_EXTENSIONS = [".txt", ".md"];
const MAX_BYTES = 1_000_000;

export function UploadDocumentButton() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);

    const name = file.name.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
      setError("Only .txt and .md files are supported.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("File is too large (1MB max).");
      return;
    }

    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);

      const res = await fetch("/api/documents/upload", { method: "POST", body });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Upload failed.");
        return;
      }

      const doc = await res.json();
      router.push(`/documents/${doc.id}`);
    } catch {
      setError("Network error during upload.");
    } finally {
      setBusy(false);
      // Allow re-selecting the same file after an error.
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-3">
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.md,text/plain,text/markdown"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="cursor-pointer rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Uploading…" : "Upload .txt / .md"}
      </button>
      {error && (
        <span role="alert" className="text-sm text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
