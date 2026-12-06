import type { SubscriptionTier } from "@/lib/AI/tiers";
import { buildExpertContext } from "./context";
import { ExpertRequestSchema } from "./input";
import { buildExpertPrompt } from "./prompt";
import { PersonalOverviewSchema, countOverviewCharacters, type PersonalOverview } from "./response";

export interface ExpertHttpResult {
  status: number;
  body: unknown;
}

// ============================================================
// SETTINGS (TWEAK ZONE)
// ============================================================
// An upper limit for the answer, in tokens. It is only a safety net: the answer
// is meant to be much shorter. It isn't a limit on the text itself.
const MAX_OUTPUT_TOKENS = 1200;
const MAX_INSIGHTS = 3;
const MAX_PRIORITIES = 3;

// A simple limit on how often one person can ask. Every call costs tokens, and
// this keeps a loop or a script from running up a bill. It is kept in memory, so
// it starts over when the server restarts. Real usage limits per tier come later.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_CALLS_PER_WINDOW = 6;
const recentCalls = new Map<string, number[]>();

function overLimit(userId: string): boolean {
  const now = Date.now();
  const calls = (recentCalls.get(userId) ?? []).filter((time) => now - time < WINDOW_MS);
  if (calls.length >= MAX_CALLS_PER_WINDOW) {
    recentCalls.set(userId, calls);
    return true;
  }
  calls.push(now);
  recentCalls.set(userId, calls);
  return false;
}

// ============================================================
// THE CALL TO CLAUDE: YOUR OWN HELPERS IN lib/AI/claude.ts
// ============================================================
export interface GeneratedOverview {
  overview: PersonalOverview;
  model: string;
}

export type GenerateFn = (
  prompt: { system: string; user: string },
  tier: SubscriptionTier
) => Promise<GeneratedOverview>;

// claude.ts is loaded here, when it is needed, and not at the top of the file.
// It throws as soon as it is loaded if ANTHROPIC_API_KEY is missing, and loading
// it here means that error is caught below and becomes a plain message in the
// panel instead of a crashed route.
const generateWithClaudeHelpers: GenerateFn = async (prompt, tier) => {
  const { generateStructuredWithClaude, getModelForTier } = await import("@/lib/AI/claude");
  const overview = await generateStructuredWithClaude({
    tier,
    system: prompt.system,
    prompt: prompt.user,
    schema: PersonalOverviewSchema,
    toolName: "career_overview",
    maxTokens: MAX_OUTPUT_TOKENS,
  });
  return { overview, model: getModelForTier(tier) };
};

// The whole request, without any web framework. The route only checks the login
// and hands the body over, which also makes this easy to test.
export async function handleExpertRequest(input: {
  userId: string;
  tier: SubscriptionTier;
  body: unknown;
  // For tests: replaces the call to Claude
  generate?: GenerateFn;
}): Promise<ExpertHttpResult> {
  const parsed = ExpertRequestSchema.safeParse(input.body);
  if (!parsed.success) return { status: 400, body: { error: "Invalid request." } };
  const request = parsed.data;

  // Only the first step has an expert so far
  if (request.step !== "personal") {
    return { status: 400, body: { error: "The AI expert is only available for the Personal Information step so far." } };
  }
  // The overview is written from the industry, the role and the level. The job
  // country and the headline are not used at this step.
  if (request.career.occupation.trim().length < 2) {
    return { status: 400, body: { error: "Choose a role first." } };
  }
  if (overLimit(input.userId)) {
    return { status: 429, body: { error: "Too many requests. Wait a few minutes and try again." } };
  }

  try {
    // ESCO is not used at this step, so it is not asked
    const context = await buildExpertContext(request, { esco: false });
    const prompt = buildExpertPrompt(context);
    const generate = input.generate ?? generateWithClaudeHelpers;
    const { overview: generated, model } = await generate(prompt, input.tier);

    // The model sometimes sends more items than asked for
    const overview: PersonalOverview = {
      ...generated,
      insights: generated.insights.slice(0, MAX_INSIGHTS),
      priorities: generated.priorities.slice(0, MAX_PRIORITIES),
    };
    const characters = countOverviewCharacters(overview);

    // THE LENGTH LOG: use these numbers to decide on a maximum later
    console.info(
      `[expert:personal] ${characters.total} characters ` +
        `(intro ${characters.intro}, insights ${characters.insights}, priorities ${characters.priorities}, closing ${characters.closing}) | ` +
        `model ${model} | tier ${input.tier}`
    );

    return { status: 200, body: { overview, meta: { model, characters } } };
  } catch (error) {
    // The details stay in the terminal. The person only gets a plain message.
    console.error("[expert:personal] failed:", error);
    return { status: 502, body: { error: "The career overview could not be created right now." } };
  }
}