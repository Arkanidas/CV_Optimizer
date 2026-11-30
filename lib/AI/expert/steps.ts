import type { CountryGuidelineKey } from "./countryProfile";

// ============================================================
// THE STEPS AS THE AI EXPERT KNOWS THEM
// ============================================================
// The same order as the tracker in the CV builder.
export const EXPERT_STEPS = ["personal", "work", "education", "skills", "additional", "review"] as const;
export type ExpertStepId = (typeof EXPERT_STEPS)[number];

// "career" is the page before the builder: the industry, role and level. It is
// what the feedback on the first step is about.
export type ExpertDataSource = "career" | ExpertStepId;

// The data the feedback of a step is about
export function previousSource(step: ExpertStepId): ExpertDataSource {
  const index = EXPERT_STEPS.indexOf(step);
  return index <= 0 ? "career" : EXPERT_STEPS[index - 1];
}

// What the tips of each step should cover. The wording follows the areas in the
// table of country differences. Edit freely.
export const STEP_FOCUS: Record<ExpertStepId, string> = {
  personal:
    "Personal information: what to include and what to leave out (photo, date of birth, nationality, address, contact details), and how the headline presents the person for the chosen role.",
  work: "Work experience: expectations around achievements, responsibilities, descriptions and dates, and how relevant the experience is to the chosen role.",
  education:
    "Education: how degrees are named, graded and structured, qualification equivalency, and how relevant the education is to the chosen role.",
  skills:
    "Skills and qualifications: how skills are presented and demonstrated, compared with what the occupation typically requires.",
  additional:
    "Additional information: languages, certificates, driving licences and other sections, and whether they matter for the role.",
  review:
    "The whole CV: format and structure, length, order of sections, language and terminology, and tone.",
};

// WHICH PART OF A COUNTRY PROFILE EACH STEP DRAWS ON. This is my mapping, from
// the keys in your example. Skills has none yet, because the example has no key
// for skills: ESCO is the only source there until you give me one.
export const STEP_PROFILE_KEYS: Record<ExpertStepId, CountryGuidelineKey[]> = {
  personal: ["photo", "personalDetails"],
  work: ["experience"],
  education: ["education"],
  skills: [],
  additional: ["additionalSections"],
  review: ["style", "length", "language"],
};

export function profileKeysFor(source: ExpertDataSource): CountryGuidelineKey[] {
  return source === "career" ? [] : STEP_PROFILE_KEYS[source];
}