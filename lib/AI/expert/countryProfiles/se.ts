import type { CountryProfileInput } from "../countryProfile";

// DRAFT. This is the example from the brief, word for word. It has NOT been
// checked against any source, so its status is "draft" and the expert ignores
// it. To start using it: check each line, add the sources, and change the
// status to "verified".
export const SE_DRAFT: CountryProfileInput = {
  code: "SE",
  country: "Sweden",
  status: "draft",
  sources: [],
  cvGuidelines: {
    photo: "Optional",
    personalDetails: "Avoid unnecessary personal information",
    style: "Clear, concise and professional",
    length: "Generally 1-2 pages",
    language: "Use the language of the job advertisement",
    education: "Use clearly understandable qualification titles",
    experience: "Emphasize relevant responsibilities and achievements",
    additionalSections: ["Languages", "Relevant certifications", "Driving license when relevant"],
  },
};