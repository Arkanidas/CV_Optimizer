import { z } from "zod";


// Removes any leaked tag markup the model emits inside tool fields.
function stripTags(s: string): string {
  return s.replace(/<\/?(?:item|parameter|function|answer)[^>]*>/gi, "").trim();
}

// Any field the model fills with text → a clean string. Missing → "".
function toCleanString(value: unknown): string {
  return typeof value === "string" ? stripTags(value) : "";
}

// Array field → real string array, whether the model sent an array,
// a single string of <item> tags, or newline-separated lines.
function toStringList(value: unknown): string[] {
  let items: unknown[];
  if (Array.isArray(value)) {
    items = value;
  } else if (typeof value === "string") {
    const tagged = [...value.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((m) => m[1]);
    items = tagged.length > 0 ? tagged : value.split(/\r?\n/);
  } else {
    items = value == null ? [] : [value];
  }
  return items
    .map((item) => (typeof item === "string" ? stripTags(item) : ""))
    .filter((item) => item.length > 0);
}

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
  intro: z.preprocess(toCleanString, z.string().min(1)).describe("..."),
  insights: z.preprocess(toStringList, z.array(z.string().min(1)).min(1)).describe("..."),
  priorities: z.preprocess(toStringList, z.array(z.string().min(1))).describe("..."),
  closing: z.preprocess(toCleanString, z.string()).describe("..."),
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