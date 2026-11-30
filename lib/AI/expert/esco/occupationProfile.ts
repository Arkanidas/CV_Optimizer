import { ESCO_VERSION, fetchOccupation, isRecord, readLabel, searchOccupations, str } from "./client";

export interface EscoSkill {
  uri: string;
  title: string;
  // For example "skill/competence" or "knowledge", if ESCO says
  type?: string;
  // For example "transversal" or "occupation-specific", if ESCO says
  reuseLevel?: string;
}

export interface EscoOccupationProfile {
  version: string;
  language: string;
  // The text that was searched for: the role the person chose
  searchedFor: string;
  // The closest ESCO occupation. It can be named differently from the role.
  uri: string;
  title: string;
  code?: string;
  description?: string;
  essentialSkills: EscoSkill[];
  optionalSkills: EscoSkill[];
  // The other occupations that matched, so a bad match can be spotted
  otherCandidates: string[];
}

export type EscoLookup =
  | { status: "ok"; profile: EscoOccupationProfile }
  | { status: "no_match" }
  | { status: "unavailable" };

const CANDIDATES = 5;

// ESCO sends the description as { en: { literal, mimetype } } or as plain text
function readDescription(value: unknown, language: string): string | undefined {
  if (typeof value === "string") return str(value);
  if (!isRecord(value)) return undefined;
  const entry = value[language];
  return typeof entry === "string" ? str(entry) : isRecord(entry) ? str(entry.literal) : undefined;
}

// The skills of an occupation are a list of links. Both the usual place (_links)
// and the other possible one (_embedded) are checked.
function readSkills(raw: Record<string, unknown>, relation: string, language: string): EscoSkill[] {
  const links = isRecord(raw._links) ? raw._links : {};
  const embedded = isRecord(raw._embedded) ? raw._embedded : {};
  const source = links[relation] ?? embedded[relation];
  const list = Array.isArray(source) ? source : isRecord(source) ? [source] : [];

  return list.flatMap((item): EscoSkill[] => {
    if (!isRecord(item)) return [];
    const uri = str(item.uri);
    const title = str(item.title) ?? readLabel(item.preferredLabel, language);
    if (!uri || !title) return [];
    return [
      {
        uri,
        title,
        type: str(item.skillType),
        reuseLevel: str(item.reuseLevel) ?? str(item.reusabilityLevel),
      },
    ];
  });
}

// Finds the closest ESCO occupation to a role and returns its essential and
// optional skills.
export async function getEscoOccupationProfile(title: string, language = "en"): Promise<EscoLookup> {
  const text = title.trim().slice(0, 100);
  if (text.length < 2) return { status: "no_match" };

  const hits = await searchOccupations(text, language, CANDIDATES);
  if (hits === null) return { status: "unavailable" };

  const best = hits[0];
  if (!best) return { status: "no_match" };

  const raw = await fetchOccupation(best.uri, language);
  if (!raw) return { status: "unavailable" };

  return {
    status: "ok",
    profile: {
      version: ESCO_VERSION,
      language,
      searchedFor: text,
      uri: best.uri,
      title: readLabel(raw.preferredLabel, language) ?? best.title,
      code: str(raw.code) ?? best.code,
      description: readDescription(raw.description, language),
      essentialSkills: readSkills(raw, "hasEssentialSkill", language),
      optionalSkills: readSkills(raw, "hasOptionalSkill", language),
      otherCandidates: hits.slice(1).map((hit) => hit.title),
    },
  };
}