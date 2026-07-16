"use client";

import { useEffect, useState } from "react";

type User = { id: string; name: string; email: string };
type Share = { id: string; permission: string; sharedWithUser: User };

export function ShareDialog({
  documentId,
  onClose,
}: {
  documentId: string;
  onClose: () => void;
}) {
  const [shares, setShares] = useState<Share[]>([]);
  const [candidates, setCandidates] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Bumped after a share/revoke to re-run the fetch below. */
  const [version, setVersion] = useState(0);

  // The effect owns the fetch so it can cancel: without the `active` guard a
  // response landing after the dialog closes would set state on an unmounted
  // component.
  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const res = await fetch(`/api/documents/${documentId}/shares`);
        if (!active) return;

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (!active) return;
          setError(data.error ?? "Could not load sharing details.");
          return;
        }

        const data = await res.json();
        if (!active) return;
        setShares(data.shares);
        setCandidates(data.candidates);
      } catch {
        if (active) setError("Network error loading sharing details.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [documentId, version]);

  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function share(userId: string) {
    setBusyUserId(userId);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not share the document.");
        return;
      }
      reload();
    } catch {
      setError("Network error while sharing.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function revoke(userId: string) {
    setBusyUserId(userId);
    setError(null);
    try {
      const res = await fetch(
        `/api/documents/${documentId}/shares?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not remove access.");
        return;
      }
      reload();
    } catch {
      setError("Network error while removing access.");
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="share-title" className="text-base font-semibold text-slate-900">
            Share document
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Anyone you share with can view and edit. Only you can delete it or
          manage sharing.
        </p>

        {error && (
          <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Loading…</p>
        ) : (
          <>
            <section className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Shared with
              </h3>
              {shares.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Not shared with anyone yet.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100">
                  {shares.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-slate-900">
                          {s.sharedWithUser.name}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {s.sharedWithUser.email}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        Can edit
                      </span>
                      <button
                        type="button"
                        onClick={() => revoke(s.sharedWithUser.id)}
                        disabled={busyUserId === s.sharedWithUser.id}
                        className="shrink-0 cursor-pointer text-xs text-slate-500 underline transition hover:text-red-600 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Add people
              </h3>
              {candidates.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">
                  Everyone already has access.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100">
                  {candidates.map((u) => (
                    <li key={u.id} className="flex items-center gap-3 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-slate-900">
                          {u.name}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {u.email}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => share(u.id)}
                        disabled={busyUserId === u.id}
                        className="shrink-0 cursor-pointer rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-slate-700 disabled:opacity-50"
                      >
                        {busyUserId === u.id ? "Sharing…" : "Share"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
