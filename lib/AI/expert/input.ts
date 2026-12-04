import { z } from "zod";
import { EXPERT_STEPS } from "./steps";

const text = (max: number) => z.string().max(max);
const month = z.string().max(7);

// A snapshot of the builder. Names, email and phone are NOT part of it: the
// expert doesn't need them, and they shouldn't be in a prompt.
export const ExpertRequestSchema = z.object({
  step: z.enum(EXPERT_STEPS),
  // "SE", or "" while no country has been chosen yet
  jobCountry: z.string().regex(/^([A-Za-z]{2})?$/),

  // The choices from the career pages
  career: z.object({
    occupation: text(80),
    industry: text(80),
    experienceLevel: text(40),
    experienceYears: text(20),
    cvType: z.enum(["general", "targeted"]).nullable().optional(),
  }),

    personal: z
    .object({
      headline: text(90),
      hasPhoto: z.boolean().optional(),
      hasPhone: z.boolean().optional(),
      hasLinkedin: z.boolean().optional(),
      location: text(80).optional(),
    })
    .optional(),

  work: z
    .array(
      z.object({
        jobTitle: text(80),
        company: text(80),
        from: month,
        to: month,
        current: z.boolean(),
        location: text(80),
        description: text(500),
      })
    )
    .max(10)
    .optional(),

  education: z
    .array(
      z.object({
        type: text(40),
        institution: text(80),
        field: text(80),
        status: z.enum(["graduated", "ongoing", "incomplete"]),
        from: month,
        to: month,
        description: text(500),
      })
    )
    .max(8)
    .optional(),

  skills: z
    .object({
      technical: z.array(text(40)).max(30),
      competences: z.array(text(40)).max(15),
      soft: z.array(text(40)).max(15),
    })
    .optional(),

  additional: z
    .object({
      languages: z.array(z.object({ name: text(40), level: text(20) })).max(10),
      licenses: z.array(z.object({ category: text(60), extras: text(80) })).max(15),
      optional: z
        .array(
          z.object({
            kind: z.enum(["volunteer", "membership", "achievement"]),
            title: text(80),
            detail: text(80),
            from: month,
            to: month,
            current: z.boolean(),
            description: text(500),
          })
        )
        .max(15),
    })
    .optional(),

  // What the expert said on the previous step, so this step can check whether
  // it was followed. Not used yet, because the expert doesn't answer yet.
  previousGuidance: z.array(text(300)).max(12).optional(),
});

export type ExpertRequest = z.infer<typeof ExpertRequestSchema>;