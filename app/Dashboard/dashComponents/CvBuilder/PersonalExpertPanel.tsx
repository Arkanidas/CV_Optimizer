"use client";

import { useMemo } from "react";
import { Check, RefreshCw, Sparkles } from "lucide-react";
import type { CvSetup } from "@/app/dashboard/dashComponents/CvHome/cvSetup";
import { SCROLLBAR } from "./cvBuilderTheme";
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
    <ul className="flex flex-col gap-4">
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

function PanelLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-violet-300/70 light:text-violet-500/80">
      {children}
    </p>
  );
}

export default function PersonalExpertPanel({ setup, hydrated }: PersonalExpertPanelProps) {
  // The overview is written from the industry, the role and the level alone
  const request = useMemo(() => buildPersonalExpertRequest({ setup }), [setup]);
  const { status, overview, error, characters, regenerate } = useExpertOverview({
    enabled: hydrated,
    request,
  });

  const isDev = process.env.NODE_ENV !== "production";

  return (
    <div className="relative h-full">
      <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#140d24]/80 p-6 light:border-slate-200 light:bg-white/90">

        {/* Header — fixed, shared by every state */}
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300 light:bg-violet-500/10 light:text-violet-600">
              <Sparkles className="h-5 w-5" />
            </span>
            <h3 className="text-xl font-semibold text-white light:text-slate-900">
              AI Career Expert
            </h3>
          </div>

          {status === "ready" && (
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-medium text-emerald-300 light:bg-emerald-500/10 light:text-emerald-600">
              Ready
            </span>
          )}
        </div>

        {/* ERROR STATE */}
        {status === "error" && (
          <div className="mt-6 flex flex-1 flex-col items-start gap-3">
            <p className="text-sm text-white/80 light:text-slate-700">
              We couldn&apos;t write your career overview this time.
            </p>
            <button
              type="button"
              onClick={regenerate}
              className="group flex items-center gap-2 rounded-full border border-violet-400/40 px-4 py-1.5 text-sm font-medium text-violet-200 transition hover:bg-violet-500/10 light:text-violet-600"
            >
              <RefreshCw className="h-4 w-4 transition-transform duration-500 group-hover:rotate-180" />
              Try again
            </button>
            {isDev && error && (
              <p className="text-xs text-white/35 light:text-slate-400">{error}</p>
            )}
          </div>
        )}

        {/* LOADING STATE */}
        {status !== "error" && status !== "ready" && (
          <div className="mt-6 flex-1">
            <Skeleton />
          </div>
        )}

        {/* READY STATE */}
        {status === "ready" && overview && (
          <div className={`mt-5 flex min-h-0 flex-1 flex-col overflow-y-auto pr-2 overscroll-contain ${SCROLLBAR}`}>
            <div className="space-y-6">

              {/* OVERVIEW */}
              <section className="space-y-2">
                <PanelLabel>Overview</PanelLabel>
                <p className="text-sm leading-relaxed text-white/85 light:text-slate-700">
                  {overview.intro}
                </p>
              </section>

              {/* EXPECTATIONS */}
              {overview.insights.length > 0 && (
                <section className="space-y-3">
                  <PanelLabel>Expectations</PanelLabel>
                  <CheckList items={overview.insights} />
                </section>
              )}

              {/* priorities / closing can get their own PanelLabel sections here later */}

              {/* dev caption */}
              {isDev && (
                <p className="pt-2 text-xs text-white/35 light:text-slate-400">
                  dev: {characters} characters (also in the browser console and the terminal)
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}