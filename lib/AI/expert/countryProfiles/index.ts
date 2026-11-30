import { CountryProfileSchema, type CountryProfile } from "../countryProfile";
import { SE_DRAFT } from "./se";

// ============================================================
// THE LIST OF COUNTRY PROFILES
// ============================================================
// One file per country, registered here with one line. A profile is checked
// when the server starts: an invalid one is skipped, with a message in the
// terminal that says what is wrong.
const CANDIDATES: unknown[] = [SE_DRAFT];

const PROFILES = new Map<string, CountryProfile>();

for (const candidate of CANDIDATES) {
  const parsed = CountryProfileSchema.safeParse(candidate);
  if (parsed.success) {
    PROFILES.set(parsed.data.code, parsed.data);
  } else {
    console.error("[expert] A country profile was skipped because it is invalid:", parsed.error.issues);
  }
}

export type ProfileStatus = "none" | "draft" | "verified";

export function getProfileStatus(code: string): ProfileStatus {
  return PROFILES.get(code.toUpperCase())?.status ?? "none";
}

// Only a verified profile is ever returned to the expert
export function getCountryProfile(code: string): CountryProfile | null {
  const profile = PROFILES.get(code.toUpperCase());
  return profile && profile.status === "verified" ? profile : null;
}