"use client";

import { useMemo } from "react";
import { Check, RefreshCw, Sparkles } from "lucide-react";
import type { CvSetup } from "@/app/dashboard/dashComponents/CvHome/cvSetup";
import { CARD, SCROLLBAR } from "./cvBuilderTheme";
import { buildPersonalExpertRequest } from "./expertRequest";
import { useExpertOverview } from "./useExpertOverview";

interface PersonalExpertPanelProps {
  setup: CvSetup | null;
  // False until the saved draft and the career choices have been read
  hydrated: boolean;
}

// The lines that stand in for the text while it is being written
function Skeleton() {
  return (
    <div role="status" className="flex flex-col gap-3">
      <p className="text-sm text-white/60 light:text-stone-600">Preparing your career overview...</p>
      {["w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-2/3"].map((width, index) => (
        <span
          key={index}
          className={`h-3 animate-pulse rounded-full bg-white/10 light:bg-stone-200 ${width}`}
        />
      ))}
    </div>
  );
}

// A short list with a check circle in front of every line, as in the other panels
function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-white/70 light:text-stone-700">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-600 light:bg-violet-700">
            <Check className="h-3 w-3 text-white" strokeWidth={3} />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function PersonalExpertPanel({ setup, hydrated }: PersonalExpertPanelProps) {
  // The overview is written from the industry, the role and the level alone
  const request = useMemo(() => buildPersonalExpertRequest({ setup }), [setup]);
  const { status, overview, error, stale, characters, regenerate } = useExpertOverview({
    enabled: hydrated,
    request,
  });

  const isDev = process.env.NODE_ENV !== "production";

  return (
    // @5xl:h-full: next to the form, the panel is exactly as tall as the form (the
    // page puts it in a box of that height) and the text scrolls inside it when
    // it is longer. Below that width the panel sits under the form at its own height.
    <aside aria-label="AI Career Expert" className={`flex flex-col rounded-3xl border p-6 sm:p-7 @5xl:h-full ${CARD}`}>
      <div className="flex shrink-0 items-center gap-3">
        <Sparkles className="h-7 w-7 shrink-0 text-violet-300 light:text-violet-600" strokeWidth={1.5} />
        <h2 className="flex-1 text-lg font-semibold text-white light:text-stone-900">AI Career Expert</h2>
        {hydrated && status === "ready" && !stale && (
          <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 light:bg-emerald-100 light:text-emerald-700">
            Ready
          </span>
        )}
        {(!hydrated || status === "loading") && (
          <span className="animate-pulse rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-200 light:bg-violet-100 light:text-violet-800">
          Choose your career direction and your personal career overview will appear here
          </span>
        )}
      </div>

      <div aria-live="polite" className={`mt-5 min-h-0 flex-1 overflow-y-auto pr-1 ${SCROLLBAR}`}>
        {(!hydrated || status === "loading") && <Skeleton />}

        {hydrated && status === "waiting" && (
          <p className="text-sm leading-relaxed text-white/60 light:text-stone-600">
            Choose your job location and your personal career overview will appear here.
          </p>
        )}

        {hydrated && status === "error" && (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm leading-relaxed text-white/70 light:text-stone-700">
              We couldn&apos;t write your career overview this time. You can carry on without it: your CV
              doesn&apos;t depend on it.
            </p>
            <button
              type="button"
              onClick={regenerate}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-violet-400/40 bg-violet-500/10 px-4 py-2 text-sm font-semibold text-violet-200 transition hover:bg-violet-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 light:border-violet-300 light:bg-violet-50 light:text-violet-800 light:hover:bg-violet-100"
            >
              <RefreshCw className="h-4 w-4" />
              Try again
            </button>
            {isDev && error && <p className="text-xs text-white/40 light:text-stone-400">dev: {error}</p>}
          </div>
        )}

        {hydrated && status === "ready" && overview && (
          <div className="flex flex-col gap-5">
            {/* The choices changed after the overview was written. Nothing is
                regenerated by itself: the person decides. */}
            {stale && (
              <div className="flex flex-col items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 light:border-amber-300 light:bg-amber-50">
                <p className="text-sm text-amber-200 light:text-amber-800">
                  Your choices have changed since this overview was written.
                </p>
                <button
                  type="button"
                  onClick={regenerate}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-400/40 px-3.5 py-1.5 text-sm font-semibold text-amber-100 transition hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 light:border-amber-400 light:text-amber-900 light:hover:bg-amber-100"
                >
                  <RefreshCw className="h-4 w-4" />
                  Update overview
                </button>
              </div>
            )}

            <p className="text-sm leading-relaxed text-white/80 light:text-stone-700">{overview.intro}</p>

            <CheckList items={overview.insights} />

            {overview.priorities.length > 0 && (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-white light:text-stone-900">
                  What to prioritize next
                </h3>
                <CheckList items={overview.priorities} />
              </div>
            )}

            {overview.closing && (
              <p className="border-t border-white/10 pt-4 text-sm leading-relaxed text-white/60 light:border-stone-300 light:text-stone-600">
                {overview.closing}
              </p>
            )}
          </div>
        )}
      </div>

      {isDev && characters !== null && status === "ready" && (
        <p className="mt-3 shrink-0 text-[11px] text-white/35 light:text-stone-400">
          dev: {characters} characters (also in the browser console and the terminal)
        </p>
      )}
    </aside>
  );
}