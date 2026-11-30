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