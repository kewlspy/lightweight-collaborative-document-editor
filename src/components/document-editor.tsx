"use client";

import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { ShareDialog } from "@/components/share-dialog";
import { MAX_TITLE_LENGTH } from "@/lib/validation";

type SaveState = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_DELAY_MS = 800;

export type DocumentEditorProps = {
  documentId: string;
  initialTitle: string;
  initialContent: string;
  role: "owner" | "shared";
  ownerName: string;
};

export function DocumentEditor({
  documentId,
  initialTitle,
  initialContent,
  role,
  ownerName,
}: DocumentEditorProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * Guards against an out-of-order response marking the document "saved" when
   * a newer request is still in flight.
   */
  const requestSeq = useRef(0);

  const save = useCallback(
    async (payload: { title?: string; content?: string }) => {
      const seq = ++requestSeq.current;
      setSaveState("saving");
      setSaveError(null);

      try {
        const res = await fetch(`/api/documents/${documentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (seq !== requestSeq.current) return; // superseded

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setSaveState("error");
          setSaveError(data.error ?? "Could not save your changes.");
          return;
        }

        setSaveState("saved");
      } catch {
        if (seq !== requestSeq.current) return;
        setSaveState("error");
        setSaveError("Network error — your latest changes are not saved.");
      }
    },
    [documentId],
  );

  const queueSave = useCallback(
    (payload: { title?: string; content?: string }) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void save(payload), AUTOSAVE_DELAY_MS);
    },
    [save],
  );

  const editor = useEditor({
    extensions: [StarterKit],
    content: initialContent,
    // Required under SSR: rendering on the server then again on the client
    // produces a hydration mismatch.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "prose-editor min-h-[60vh] w-full max-w-none px-6 py-6 focus:outline-none",
      },
    },
    onUpdate: ({ editor }) => queueSave({ content: editor.getHTML() }),
  });

  // v3 no longer re-renders the component on every transaction, so toolbar
  // active states must be pulled explicitly.
  const editorState = useEditorState({
    editor,
    selector: ({ editor }) => ({
      isBold: editor?.isActive("bold") ?? false,
      isItalic: editor?.isActive("italic") ?? false,
      isUnderline: editor?.isActive("underline") ?? false,
      isH1: editor?.isActive("heading", { level: 1 }) ?? false,
      isH2: editor?.isActive("heading", { level: 2 }) ?? false,
      isH3: editor?.isActive("heading", { level: 3 }) ?? false,
      isBulletList: editor?.isActive("bulletList") ?? false,
      isOrderedList: editor?.isActive("orderedList") ?? false,
    }),
  });

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Last-ditch warning if the user closes the tab mid-save.
  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (saveState === "saving" || saveState === "error") e.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveState]);

  function onTitleChange(next: string) {
    setTitle(next);
    if (next.trim().length === 0) {
      // Don't send a save we know the server will reject.
      setTitleError("Title cannot be empty.");
      if (timerRef.current) clearTimeout(timerRef.current);
      setSaveState("idle");
      return;
    }
    setTitleError(null);
    queueSave({ title: next.trim() });
  }

  async function onDelete() {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/documents/${documentId}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/documents");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setSaveError(data.error ?? "Could not delete the document.");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-6 py-3">
          <Link
            href="/documents"
            className="shrink-0 rounded-md px-2 py-1 text-sm text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            ← Docs
          </Link>

          <div className="min-w-0 flex-1">
            <input
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              maxLength={MAX_TITLE_LENGTH}
              aria-label="Document title"
              aria-invalid={titleError ? true : undefined}
              className={`w-full rounded-md border border-transparent px-2 py-1 text-base font-medium text-slate-900 transition hover:border-slate-200 focus:border-slate-300 focus:bg-white focus:outline-none ${
                titleError ? "border-red-300 bg-red-50" : ""
              }`}
            />
            {titleError && (
              <p role="alert" className="px-2 text-xs text-red-600">
                {titleError}
              </p>
            )}
          </div>

          <SaveIndicator state={saveState} />

          {role === "shared" && (
            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
              Shared by {ownerName}
            </span>
          )}

          {role === "owner" && (
            <>
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="shrink-0 cursor-pointer rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-slate-700"
              >
                Share
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="shrink-0 cursor-pointer rounded-md border border-slate-200 px-2.5 py-1.5 text-sm text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                Delete
              </button>
            </>
          )}
        </div>

        {saveError && (
          <div
            role="alert"
            className="border-t border-red-200 bg-red-50 px-6 py-2 text-center text-sm text-red-700"
          >
            {saveError}{" "}
            <button
              type="button"
              onClick={() =>
                void save({ title: title.trim(), content: editor?.getHTML() ?? "" })
              }
              className="cursor-pointer font-medium underline"
            >
              Retry
            </button>
          </div>
        )}

        <Toolbar editor={editor} state={editorState} />
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <EditorContent editor={editor} />
        </div>
      </main>

      {shareOpen && (
        <ShareDialog documentId={documentId} onClose={() => setShareOpen(false)} />
      )}
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const label = {
    idle: "",
    saving: "Saving…",
    saved: "Saved",
    error: "Not saved",
  }[state];

  if (!label) return <span className="w-16 shrink-0" aria-hidden />;

  return (
    <span
      role="status"
      aria-live="polite"
      className={`w-16 shrink-0 text-right text-xs ${
        state === "error" ? "text-red-600" : "text-slate-400"
      }`}
    >
      {label}
    </span>
  );
}

type ToolbarState = {
  isBold: boolean;
  isItalic: boolean;
  isUnderline: boolean;
  isH1: boolean;
  isH2: boolean;
  isH3: boolean;
  isBulletList: boolean;
  isOrderedList: boolean;
};

function Toolbar({
  editor,
  state,
}: {
  editor: Editor | null;
  state: ToolbarState | null | undefined;
}) {
  // Both are null on the server and on the first client render, since
  // immediatelyRender is false.
  if (!editor || !state) return null;

  const buttons: { label: string; title: string; active: boolean; run: () => void }[] = [
    {
      label: "B",
      title: "Bold (Ctrl+B)",
      active: state.isBold,
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "I",
      title: "Italic (Ctrl+I)",
      active: state.isItalic,
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "U",
      title: "Underline (Ctrl+U)",
      active: state.isUnderline,
      run: () => editor.chain().focus().toggleUnderline().run(),
    },
    {
      label: "H1",
      title: "Heading 1",
      active: state.isH1,
      run: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      label: "H2",
      title: "Heading 2",
      active: state.isH2,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: "H3",
      title: "Heading 3",
      active: state.isH3,
      run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      label: "• List",
      title: "Bulleted list",
      active: state.isBulletList,
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: "1. List",
      title: "Numbered list",
      active: state.isOrderedList,
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
  ];

  return (
    <div className="border-t border-slate-200 bg-slate-50/80">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-1 px-6 py-1.5">
        {buttons.map((b) => (
          <button
            key={b.label}
            type="button"
            title={b.title}
            aria-label={b.title}
            aria-pressed={b.active}
            onClick={b.run}
            className={`cursor-pointer rounded px-2 py-1 text-xs font-medium transition ${
              b.active
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-200"
            }`}
          >
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
}
