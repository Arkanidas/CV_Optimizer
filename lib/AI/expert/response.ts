import { z } from "zod";
import { hasToolMarkup, splitOnToolMarkup, stripToolMarkup } from "@/lib/AI/cleanModelText";

function cleanStringList(value: unknown): string[] {
  const arr = Array.isArray(value) ? value : value == null ? [] : [value];
  return arr
    .flatMap((item) =>
      typeof item === "string" && hasToolMarkup(item) ? splitOnToolMarkup(item) : [item]
    )
    .map((item) => (typeof item === "string" ? stripToolMarkup(item).trim() : ""))
    .filter((item) => item.length > 0);
}

function cleanString(value: unknown): unknown {
  return typeof value === "string" ? stripToolMarkup(value).trim() : value;
}

// Array of strings that tolerates the markup leak, then enforces min length.
const StringList = (min: number) =>
  z.preprocess(cleanStringList, z.array(z.string().min(1)).min(min));

// Single string that tolerates the markup leak.
const CleanString = (min: number) =>
  z.preprocess(cleanString, z.string().min(min));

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
  intro: CleanString(1).describe("..."),        // your existing describe text
  insights: StringList(1).describe("..."),       // was z.array(z.string().min(1)).min(1)
  priorities: StringList(0).describe("..."),      // was z.array(z.string().min(1))
  closing: CleanString(0).describe("..."),        // closing can be empty, panel handles it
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