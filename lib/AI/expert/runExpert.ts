import Anthropic from "@anthropic-ai/sdk";
import { PersonalOverviewSchema, type PersonalOverview } from "./response";

// ============================================================
// THE MODEL (TWEAK ZONE)
// ============================================================
// The model for each subscription tier. These are the names from your
// tiers.ts as I know them from our earlier work. If tiers.ts already has a
// lookup, make modelForTier return that instead.
const MODEL_BY_TIER: Record<string, string> = {
  free: "claude-haiku-4-5-20251001",
  standard: "claude-sonnet-5",
  pro: "claude-opus-4-8",
};

export function modelForTier(tier: string): string {
  return MODEL_BY_TIER[tier] ?? MODEL_BY_TIER.free;
}

// An upper limit for the answer, in tokens. It is only a safety net: the answer
// is meant to be much shorter. It isn't a limit on the text itself.
const MAX_OUTPUT_TOKENS = 1200;
// An answer that can't be read is asked for once more. A failed request is not.
const ATTEMPTS = 2;
const MAX_INSIGHTS = 3;
const MAX_PRIORITIES = 3;

// ============================================================
// THE ONLY PLACE THAT TALKS TO THE AI PROVIDER
// ============================================================
export interface ModelReply {
  text: string;
  inputTokens: number;
  outputTokens: number;
  stopReason: string | null;
}

export type CompleteFn = (args: {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
}) => Promise<ModelReply>;

let client: Anthropic | null = null;

// Reads ANTHROPIC_API_KEY from the environment, like the rest of the app
const completeWithAnthropic: CompleteFn = async ({ model, system, user, maxTokens }) => {
  client ??= new Anthropic();
  const message = await client.messages.create({
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: user }],
  });
  return {
    text: message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join(""),
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
    stopReason: message.stop_reason,
  };
};

// ============================================================
// READING THE ANSWER
// ============================================================
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Removes anything that looks like a tag or markdown, which the model
// sometimes leaves in
function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/<[^>]*>/g, " ").replace(/\*\*|__/g, "").replace(/\s+/g, " ").trim();
}

// A list, even when the model sent one string with line breaks instead
function cleanList(value: unknown): string[] {
  const items = Array.isArray(value) ? value : typeof value === "string" ? value.split(/\n+/) : [];
  return items
    .map((item) => cleanText(typeof item === "string" ? item.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "") : ""))
    .filter(Boolean);
}

// The first { to the last }, so a code fence or a sentence around it is ignored
function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("there was no JSON object in the answer");
  return JSON.parse(text.slice(start, end + 1));
}

function normalize(raw: unknown): unknown {
  const source = isRecord(raw) ? raw : {};
  return {
    intro: cleanText(source.intro),
    insights: cleanList(source.insights).slice(0, MAX_INSIGHTS),
    priorities: cleanList(source.priorities).slice(0, MAX_PRIORITIES),
    closing: cleanText(source.closing),
  };
}

// ============================================================
// THE REQUEST
// ============================================================
export interface GenerationMeta {
  model: string;
  attempts: number;
  usage: { inputTokens: number; outputTokens: number };
  stopReason: string | null;
}

export class ExpertGenerationError extends Error {}

export async function generatePersonalOverview(
  prompt: { system: string; user: string },
  tier: string,
  complete: CompleteFn = completeWithAnthropic
): Promise<{ overview: PersonalOverview; meta: GenerationMeta }> {
  const model = modelForTier(tier);
  const usage = { inputTokens: 0, outputTokens: 0 };
  let problem = "no attempt was made";

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    // A failed request (no connection, no credit, rate limit) throws here and is
    // NOT retried: asking again would only cost more.
    const reply = await complete({ model, system: prompt.system, user: prompt.user, maxTokens: MAX_OUTPUT_TOKENS });
    usage.inputTokens += reply.inputTokens;
    usage.outputTokens += reply.outputTokens;

    try {
      const parsed = PersonalOverviewSchema.safeParse(normalize(extractJson(reply.text)));
      if (parsed.success) {
        return { overview: parsed.data, meta: { model, attempts: attempt, usage, stopReason: reply.stopReason } };
      }
      problem = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
    } catch (error) {
      problem = error instanceof Error ? error.message : "the answer could not be read";
    }
    console.error(`[expert:personal] attempt ${attempt} of ${ATTEMPTS} gave an unusable answer: ${problem} (stop reason: ${reply.stopReason})`);
  }

  throw new ExpertGenerationError(`The answer was unusable after ${ATTEMPTS} attempts: ${problem}`);
}