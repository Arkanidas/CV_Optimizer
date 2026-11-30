import { z } from "zod";

// ============================================================
// THE SHAPE OF A COUNTRY PROFILE
// ============================================================
// The guidelines a profile can hold. These are the keys from the example in
// the brief. Every one is optional, so a profile can start small and grow. A
// key that isn't in this list is rejected, so a typo can't hide.
// To add a guideline later (for example one for skills), add one line here and
// add it to STEP_PROFILE_KEYS in steps.ts.
export const CountryGuidelinesSchema = z
  .object({
    photo: z.string(),
    personalDetails: z.string(),
    style: z.string(),
    length: z.string(),
    language: z.string(),
    education: z.string(),
    experience: z.string(),
    additionalSections: z.array(z.string()),
  })
  .partial()
  .strict();

export type CountryGuidelineKey = keyof z.infer<typeof CountryGuidelinesSchema>;

export const CountryProfileSchema = z
  .object({
    // The two-letter code used everywhere in the app, for example "SE"
    code: z.string().regex(/^[A-Z]{2}$/),
    country: z.string().min(1),
    // "draft" profiles are read but never used. Only "verified" ones reach the
    // expert, and they must say where the information comes from.
    status: z.enum(["draft", "verified"]),
    // Where the information comes from: EURES, a national employment service,
    // an authority, an employer page...
    sources: z.array(
      z.object({ name: z.string().min(1), url: z.string().optional(), retrievedOn: z.string().optional() }).strict()
    ),
    // When someone last checked the profile, as YYYY-MM-DD
    lastReviewed: z.string().optional(),
    cvGuidelines: CountryGuidelinesSchema,
  })
  .strict()
  .refine((profile) => profile.status !== "verified" || profile.sources.length > 0, {
    message: "A verified profile needs at least one source.",
    path: ["sources"],
  });

export type CountryProfile = z.infer<typeof CountryProfileSchema>;
// What you write by hand, before it has been checked
export type CountryProfileInput = z.input<typeof CountryProfileSchema>;