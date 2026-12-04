import { getJobCountry } from "@/app/dashboard/dashComponents/CvBuilder/JobCountries";
import { getCountryProfile, getProfileStatus, type ProfileStatus } from "./countryProfiles";
import type { CountryProfile } from "./countryProfile";
import { getEscoOccupationProfile, type EscoLookup } from "./esco/occupationProfile";
import type { ExpertRequest } from "./input";
import { previousSource, type ExpertDataSource } from "./steps";

// ESCO is asked in English for now, because the role titles come from our
// English lists. A country-to-language choice can be added here later.
const ESCO_LANGUAGE = "en";

// "skipped" means ESCO was deliberately not asked. The Personal Information
// step doesn't use ESCO yet.
export type ContextEsco = EscoLookup | { status: "skipped" };

// Everything the expert is given, before it is turned into a prompt
export interface ExpertContext {
  request: ExpertRequest;
  country: {
    code: string;
    name: string | null;
    profileStatus: ProfileStatus;
    // Only set for a verified profile
    profile: CountryProfile | null;
  };
  esco: ContextEsco;
  // Which data the feedback is about, and that data as it was sent
  previousSource: ExpertDataSource;
  previousData: unknown | null;
  // What has been entered so far in the current step
  currentData: unknown | null;
}

export interface ContextOptions {
  // false = don't ask ESCO at all. The default is true.
  esco?: boolean;
}

function pickSection(request: ExpertRequest, source: ExpertDataSource): unknown | null {
  switch (source) {
    case "career":
      return request.career;
    case "personal":
      return request.personal ?? null;
    case "work":
      return request.work ?? null;
    case "education":
      return request.education ?? null;
    case "skills":
      return request.skills ?? null;
    case "additional":
      return request.additional ?? null;
    case "review":
      return null;
  }
}

export async function buildExpertContext(
  request: ExpertRequest,
  options: ContextOptions = {}
): Promise<ExpertContext> {
  const code = request.jobCountry.toUpperCase();
  const before = previousSource(request.step);
  const useEsco = options.esco ?? true;

  return {
    request,
    country: {
      code,
      name: getJobCountry(code)?.name ?? null,
      profileStatus: getProfileStatus(code),
      profile: getCountryProfile(code),
    },
    esco: useEsco
      ? await getEscoOccupationProfile(request.career.occupation, ESCO_LANGUAGE)
      : { status: "skipped" },
    previousSource: before,
    previousData: pickSection(request, before),
    currentData: pickSection(request, request.step),
  };
}