import { getJobCountry } from "@/app/dashboard/dashComponents/CvBuilder/JobCountries";
import { buildExpertContext } from "./context";
import { ExpertRequestSchema } from "./input";
import { buildExpertPrompt } from "./prompt";
import { countOverviewCharacters } from "./response";
import { generatePersonalOverview, type CompleteFn } from "./runExpert";

export interface ExpertHttpResult {
  status: number;
  body: unknown;
}

// ============================================================
// A SIMPLE LIMIT ON HOW OFTEN ONE PERSON CAN ASK (TWEAK ZONE)
// ============================================================
// Every call costs tokens. This keeps a loop or a script from running up a bill.
// It is kept in memory, so it starts over when the server restarts. Real usage
// limits per tier come later.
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

// The whole request, without any web framework. The route only checks the login
// and hands the body over, which also makes this easy to test.
export async function handleExpertRequest(input: {
  userId: string;
  tier: string;
  body: unknown;
  // For tests: replaces the call to the AI provider
  complete?: CompleteFn;
}): Promise<ExpertHttpResult> {
  const parsed = ExpertRequestSchema.safeParse(input.body);
  if (!parsed.success) return { status: 400, body: { error: "Invalid request." } };
  const request = parsed.data;

  // Only the first step has an expert so far
  if (request.step !== "personal") {
    return { status: 400, body: { error: "The AI expert is only available for the Personal Information step so far." } };
  }
  if (!getJobCountry(request.jobCountry.toUpperCase())) {
    return { status: 400, body: { error: "Choose a job location first." } };
  }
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
    const { overview, meta } = await generatePersonalOverview(prompt, input.tier, input.complete);

    const characters = countOverviewCharacters(overview);
    const usedCountryProfile = context.country.profile !== null;

    // THE LENGTH LOG: use these numbers to decide on a maximum later
    console.info(
      `[expert:personal] ${characters.total} characters ` +
        `(intro ${characters.intro}, insights ${characters.insights}, priorities ${characters.priorities}, closing ${characters.closing}) | ` +
        `tokens in ${meta.usage.inputTokens}, out ${meta.usage.outputTokens} | ` +
        `model ${meta.model} | attempts ${meta.attempts} | stop ${meta.stopReason} | ` +
        `country ${context.country.code} (profile: ${context.country.profileStatus})`
    );

    return {
      status: 200,
      body: {
        overview,
        meta: { model: meta.model, attempts: meta.attempts, usage: meta.usage, characters, usedCountryProfile },
      },
    };
  } catch (error) {
    // The details stay in the terminal. The person only gets a plain message.
    console.error("[expert:personal] failed:", error);
    return { status: 502, body: { error: "The career overview could not be created right now." } };
  }
}