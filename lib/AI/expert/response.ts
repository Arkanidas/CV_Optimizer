import { z } from "zod";

export const ExpertResponseSchema = z.object({
  // Part 1: about the previous step's data. null when there was none.
  feedback: z
    .object({
      // How relevant and well matched the data is. It sets how warmly it praises.
      rating: z.enum(["strong", "good", "partial", "weak", "not_enough_data"]),
      message: z.string(),
      positives: z.array(z.string()),
    })
    .nullable(),

  // Part 2: for the current step
  guidance: z.object({
    thinkAbout: z.array(z.string()),
    recommendations: z.array(z.string()),
    avoid: z.array(z.string()),
  }),

  // Which sources the answer was built on
  basis: z.object({
    usedCountryProfile: z.boolean(),
    usedEsco: z.boolean(),
  }),
});

export type ExpertResponse = z.infer<typeof ExpertResponseSchema>;

// The same shape, written for the model. Keep it in sync with the schema above.
export const RESPONSE_SHAPE = `{
  "feedback": null | {
    "rating": "strong" | "good" | "partial" | "weak" | "not_enough_data",
    "message": "one to three sentences",
    "positives": ["up to 4 short items"]
  },
  "guidance": {
    "thinkAbout": ["up to 4 short items"],
    "recommendations": ["up to 4 short items"],
    "avoid": ["up to 3 short items, only when a source above supports them"]
  },
  "basis": { "usedCountryProfile": true | false, "usedEsco": true | false }
}`;

// ============================================================
// THE PERSONAL INFORMATION STEP
// ============================================================
// The first step has nothing before it to give feedback on, so the answer is ONE
// section: a personal career overview. It comes back through the tool call in
// claude.ts, so the descriptions below are what the model reads about each field.
export const PersonalOverviewSchema = z.object({
  intro: z.string().min(1).describe("One or two sentences that establish the person's career direction."),
  insights: z
    .array(z.string().min(1))
    .min(1)
    .describe(
      "Two or three short, specific insights: what employers look for, which competencies and qualities matter, and how CV conventions commonly differ across Europe for this role."
    ),
  priorities: z
    .array(z.string().min(1))
    .describe("Two or three short pieces of guidance on what to prioritize in the upcoming CV steps."),
  closing: z.string().describe("One short encouraging sentence."),
});

export type PersonalOverview = z.infer<typeof PersonalOverviewSchema>;

// How many characters the overview has, in total and per part. Used for logging,
// so you can see how long the answers really are.
export interface OverviewCharacters {
  total: number;
  intro: number;
  insights: number;
  priorities: number;
  closing: number;
}

export function countOverviewCharacters(overview: PersonalOverview): OverviewCharacters {
  const sum = (items: string[]) => items.reduce((total, item) => total + item.length, 0);
  const intro = overview.intro.length;
  const insights = sum(overview.insights);
  const priorities = sum(overview.priorities);
  const closing = overview.closing.length;
  return { total: intro + insights + priorities + closing, intro, insights, priorities, closing };
}