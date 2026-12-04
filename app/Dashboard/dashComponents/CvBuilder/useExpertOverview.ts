"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ExpertRequest } from "@/lib/AI/expert/input";
import type { OverviewCharacters, PersonalOverview } from "@/lib/AI/expert/response";

// ============================================================
// THE SESSION CACHE: ONE GENERATION PER SESSION
// ============================================================
// The overview is written once and kept in this browser tab's session, so
// leaving the step and coming back, or reloading the page, never costs
// another generation. It is only replaced when the person presses "Update
// overview" or "Try again". Call clearExpertCache() when the builder is
// started over.
const CACHE_KEY = "cvExpert:personal";

// How long to wait after the last change before the request is sent, in ms.
// It stops a quick second choice of country from paying for two generations.
export const AUTO_START_DELAY_MS = 600;

interface CachedOverview {
  fingerprint: string;
  createdAt: string;
  overview: PersonalOverview;
  characters: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

function isOverview(value: unknown): value is PersonalOverview {
  return (
    isRecord(value) &&
    typeof value.intro === "string" &&
    isStringList(value.insights) &&
    isStringList(value.priorities) &&
    typeof value.closing === "string"
  );
}

function readCache(): CachedOverview | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      isRecord(parsed) &&
      typeof parsed.fingerprint === "string" &&
      typeof parsed.createdAt === "string" &&
      typeof parsed.characters === "number" &&
      isOverview(parsed.overview)
    ) {
      return parsed as unknown as CachedOverview;
    }
  } catch {
    // unreadable or blocked storage: treated as no cache
  }
  return null;
}

function writeCache(entry: CachedOverview) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    // storage full or blocked: the overview just won't survive a reload
  }
}

export function clearExpertCache() {
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // nothing to clear
  }
}

// What the overview was written for. The headline is NOT part of it, because it
// changes with every key press and must not cause a new generation.
function fingerprintOf(request: ExpertRequest | null): string {
  if (!request) return "";
  return [request.jobCountry, request.career.occupation, request.career.industry, request.career.experienceLevel]
    .join("|")
    .toLowerCase();
}

// ============================================================
// THE REQUEST
// ============================================================
interface ApiSuccess {
  overview: PersonalOverview;
  meta: {
    model: string;
    attempts: number;
    usage: { inputTokens: number; outputTokens: number };
    characters: OverviewCharacters;
    usedCountryProfile: boolean;
  };
}

// Requests that are running right now. A second call for the same choices
// (for example React's double start in development) shares the first one.
const inflight = new Map<string, Promise<ApiSuccess>>();

async function fetchOverview(request: ExpertRequest): Promise<ApiSuccess> {
  const response = await fetch("/api/cv/expert", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // not JSON: handled below
  }

  if (!response.ok || !isRecord(data) || !isOverview(data.overview) || !isRecord(data.meta)) {
    const message = isRecord(data) && typeof data.error === "string" ? data.error : `HTTP ${response.status}`;
    throw new Error(message);
  }

  const result = data as unknown as ApiSuccess;

  // THE LENGTH LOG: use these numbers to decide on a maximum later
  const { characters, usage, model } = result.meta;
  console.info(
    `[expert:personal] ${characters.total} characters ` +
      `(intro ${characters.intro}, insights ${characters.insights}, priorities ${characters.priorities}, closing ${characters.closing}) | ` +
      `tokens in ${usage.inputTokens}, out ${usage.outputTokens} | model ${model}`
  );
  return result;
}

// ============================================================
// THE HOOK
// ============================================================
export type OverviewStatus = "waiting" | "loading" | "ready" | "error";

export function useExpertOverview({ enabled, request }: { enabled: boolean; request: ExpertRequest | null }) {
  const fingerprint = fingerprintOf(request);

  const [status, setStatus] = useState<OverviewStatus>("waiting");
  const [overview, setOverview] = useState<PersonalOverview | null>(null);
  // What the overview on screen was written for
  const [cachedFingerprint, setCachedFingerprint] = useState("");
  const [characters, setCharacters] = useState<number | null>(null);
  const [error, setError] = useState("");

  // The newest request, for the timer and the buttons to read. Updated before
  // the effect below runs.
  const latest = useRef({ request, fingerprint });
  useEffect(() => {
    latest.current = { request, fingerprint };
  });

  // The choices an automatic attempt has already failed for. It isn't tried
  // again until the person presses "Try again", so a failure can't loop.
  const failedFor = useRef("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const generate = useCallback(async () => {
    const { request: current, fingerprint: key } = latest.current;
    if (!current) return;

    setStatus("loading");
    setError("");

    try {
      let pending = inflight.get(key);
      if (!pending) {
        pending = fetchOverview(current).finally(() => inflight.delete(key));
        inflight.set(key, pending);
      }
      const data = await pending;

      writeCache({
        fingerprint: key,
        createdAt: new Date().toISOString(),
        overview: data.overview,
        characters: data.meta.characters.total,
      });
      failedFor.current = "";

      if (!mounted.current) return;
      setOverview(data.overview);
      setCachedFingerprint(key);
      setCharacters(data.meta.characters.total);
      setStatus("ready");
    } catch (caught) {
      failedFor.current = key;
      if (!mounted.current) return;
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    // An overview from earlier in this session is always used, even when the
    // choices have changed since (that is shown as "stale"): nothing is
    // generated automatically a second time.
    const cached = readCache();
    if (cached) {
      setOverview(cached.overview);
      setCachedFingerprint(cached.fingerprint);
      setCharacters(cached.characters);
      setStatus("ready");
      return;
    }

    // Not enough to write an overview yet (no job location chosen)
    if (!fingerprint) {
      setStatus("waiting");
      return;
    }

    if (failedFor.current === fingerprint) return;

    setStatus("loading");
    const timer = setTimeout(() => {
      void generate();
    }, AUTO_START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [enabled, fingerprint, generate]);

  // The overview was written for other choices than the current ones
  const stale =
    status === "ready" && fingerprint !== "" && cachedFingerprint !== "" && cachedFingerprint !== fingerprint;

  // Used by "Update overview" and "Try again". This is the only way to spend
  // a second generation.
  const regenerate = useCallback(() => {
    failedFor.current = "";
    void generate();
  }, [generate]);

  return { status, overview, error, stale, characters, regenerate };
}