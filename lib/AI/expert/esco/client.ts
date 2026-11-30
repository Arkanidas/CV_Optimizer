// The ESCO web service. It is only used on the server.
// ESCO is the European Commission's classification of occupations and skills.

export const ESCO_BASE_URL = "https://ec.europa.eu/esco/api";

// The hosted API answers from an OLD version of the classification unless a
// version is named. This pins one, so the data doesn't change under you. Check
// the list of available versions on the ESCO web service page and change it
// here if needed.
export const ESCO_VERSION = "v1.2.0";

const TIMEOUT_MS = 8000;
// ESCO changes on a cycle of years, so a response can be kept for a week
const CACHE_SECONDS = 60 * 60 * 24 * 7;

// ---- small helpers for reading answers whose shape isn't guaranteed ----

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const str = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

// { "en": "web developer", "sv": "webbutvecklare" } becomes the label in one language
export function readLabel(value: unknown, language: string): string | undefined {
  return isRecord(value) ? str(value[language]) : undefined;
}

// ---- the request ----

async function escoGet(path: string, params: Record<string, string | number>): Promise<unknown | null> {
  const url = new URL(`${ESCO_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  url.searchParams.set("selectedVersion", ESCO_VERSION);

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: CACHE_SECONDS },
    });
    if (!response.ok) {
      console.error(`[esco] ${path} answered ${response.status}`);
      return null;
    }
    return await response.json();
  } catch (error) {
    // The service can be down or slow. The caller treats null as "unavailable".
    console.error(`[esco] ${path} failed`, error);
    return null;
  }
}

export interface EscoOccupationHit {
  uri: string;
  title: string;
  code?: string;
}

// Searches the occupations pillar. null means ESCO couldn't be reached.
export async function searchOccupations(
  text: string,
  language: string,
  limit: number
): Promise<EscoOccupationHit[] | null> {
  const json = await escoGet("/search", { text, type: "occupation", language, limit });
  if (!isRecord(json)) return null;

  const embedded = isRecord(json._embedded) ? json._embedded : {};
  const results = Array.isArray(embedded.results) ? embedded.results : [];

  return results.flatMap((item): EscoOccupationHit[] => {
    if (!isRecord(item)) return [];
    const uri = str(item.uri);
    const title = str(item.title) ?? readLabel(item.preferredLabel, language);
    return uri && title ? [{ uri, title, code: str(item.code) }] : [];
  });
}

// One occupation, as ESCO sends it. null means ESCO couldn't be reached.
export async function fetchOccupation(uri: string, language: string): Promise<Record<string, unknown> | null> {
  const json = await escoGet("/resource/occupation", { uri, language });
  return isRecord(json) ? json : null;
}