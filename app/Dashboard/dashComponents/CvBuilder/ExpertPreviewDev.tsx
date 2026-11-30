"use client";

import { useState } from "react";
import type { ExpertRequest } from "@/lib/AI/expert/input";

interface Preview {
  availability: unknown;
  prompt: { system: string; user: string };
}

// Development only. It renders nothing in production.
export default function ExpertPreviewDev({ request }: { request: ExpertRequest | null }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);

  if (process.env.NODE_ENV === "production") return null;

  async function load() {
    setOpen(true);
    setError("");
    setPreview(null);

    if (!request) {
      setError("Nothing to preview yet: a role has to be chosen first.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/cv/expert/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const raw = await response.text();

      let data: unknown = null;
      try {
        data = JSON.parse(raw);
      } catch {
        // not JSON: handled below
      }

      if (data === null) {
        // The server answered, but not with JSON: usually an error page from Next.js
        const pageTitle = raw.match(/<title>([^<]*)<\/title>/i)?.[1];
        setError(
          `HTTP ${response.status} ${response.statusText}\n` +
            `The server did not answer with JSON.\n` +
            `Page title: ${pageTitle ?? "none"}\n\n` +
            `Start of the answer:\n${raw.slice(0, 600)}\n\n` +
            `The real error is printed in the terminal where "npm run dev" is running.`
        );
      } else if (!response.ok) {
        setError(`HTTP ${response.status}\n${JSON.stringify(data, null, 2)}`);
      } else {
        setPreview(data as Preview);
      }
    } catch (caught) {
      setError(
        `The request failed before any answer came back: ${caught instanceof Error ? caught.message : String(caught)}\n` +
          `Is the dev server still running?`
      );
    } finally {
      setLoading(false);
    }
  }

  const box =
    "max-h-60 overflow-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-black/40 p-3 text-xs text-white/80 light:border-stone-300 light:bg-stone-50 light:text-stone-800";

  return (
    <div className="fixed bottom-4 right-24 z-50 flex max-w-[min(90vw,40rem)] flex-col items-end gap-2">
      {open && (
        <div className="w-full rounded-2xl border border-violet-400/40 bg-[#17131f] p-4 shadow-2xl light:border-violet-300 light:bg-white">
          <div className="mb-3 flex items-center justify-between gap-4">
            <p className="text-sm font-semibold text-white light:text-stone-900">
              What the AI expert would receive (step: {request?.step ?? "none"})
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer text-sm text-white/60 hover:text-white light:text-stone-500 light:hover:text-stone-900"
            >
              Close
            </button>
          </div>

          {loading && <p className="text-sm text-white/60 light:text-stone-500">Loading...</p>}
          {error && <pre className={box}>{error}</pre>}
          {preview && (
            <div className="flex max-h-[60vh] flex-col gap-3 overflow-auto">
              <pre className={box}>{JSON.stringify(preview.availability, null, 2)}</pre>
              <p className="text-xs font-semibold text-white/70 light:text-stone-600">System prompt</p>
              <pre className={box}>{preview.prompt.system}</pre>
              <p className="text-xs font-semibold text-white/70 light:text-stone-600">User message</p>
              <pre className={box}>{preview.prompt.user}</pre>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={load}
        className="cursor-pointer rounded-full border border-violet-400/50 bg-[#17131f] px-4 py-2 text-xs font-semibold text-violet-200 shadow-lg transition hover:bg-violet-500/20 light:border-violet-300 light:bg-white light:text-violet-800 light:hover:bg-violet-50"
      >
        Expert preview (dev)
      </button>
    </div>
  );
}