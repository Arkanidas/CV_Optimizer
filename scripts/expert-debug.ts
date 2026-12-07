// scripts/expert-debug.ts
// Run: npx tsx --env-file=.env.local scripts/expert-debug.ts [free|standard|pro] [maxTokens]
import { PersonalOverviewSchema } from "../lib/AI/expert/response";
import { anthropic, getModelForTier } from "../lib/AI/claude";
import type { SubscriptionTier } from "../lib/AI/tiers";
import { z } from "zod";

const tier = (process.argv[2] ?? "free") as SubscriptionTier;
const maxTokens = Number(process.argv[3] ?? 1200);
const model = getModelForTier(tier);

const system =
  "You are a career expert. Write a short career overview for someone starting a CV. " +
  "Do not invent skills or achievements. Keep it concise.";
const prompt = `<career_direction>{"occupation":"Frontend Developer","industry":"IT & Software","experienceLevel":"Junior","experienceYears":"1-2"}</career_direction>\nWrite the career overview now.`;

async function main() {
  console.log(`tier=${tier} model=${model} maxTokens=${maxTokens}`);
  const started = Date.now();
  try {
    const message = await anthropic.messages.create({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: prompt }],
      tools: [
        {
          name: "career_overview",
          description: "Return the extracted data matching the required structure.",
          input_schema: z.toJSONSchema(PersonalOverviewSchema) as any,
        },
      ],
      tool_choice: { type: "tool", name: "career_overview" },
    });

    console.log(`time: ${Date.now() - started} ms`);
    console.log("stop_reason:", message.stop_reason);
    console.log("usage:", message.usage);

    const block = message.content.find((b) => b.type === "tool_use");
    if (!block || block.type !== "tool_use") {
      console.log("No tool_use block. Content:", JSON.stringify(message.content).slice(0, 800));
      return;
    }

    console.log("raw tool input:\n", JSON.stringify(block.input, null, 2));
    const parsed = PersonalOverviewSchema.safeParse(block.input);
    console.log(parsed.success ? "\nVALID" : "\nINVALID:\n" + JSON.stringify(parsed.error.issues, null, 2));
  } catch (err: any) {
    console.log(`time: ${Date.now() - started} ms`);
    console.log("API ERROR status:", err?.status);
    console.log(err?.error ?? err?.message ?? err);
  }
}

main();