import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ExpertRequestSchema } from "@/lib/AI/expert/input";
import { buildExpertContext } from "@/lib/AI/expert/context";
import { buildExpertPrompt } from "@/lib/AI/expert/prompt";

// Builds the context and the prompt for a step and returns them, so you can
// see what the AI expert would receive. It does NOT call the AI, so it costs
// nothing. For development only. It is switched off in production.
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ExpertRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const context = await buildExpertContext(parsed.data, { esco: parsed.data.step !== "personal" });
  const prompt = buildExpertPrompt(context);

  return NextResponse.json({
    availability: {
      step: parsed.data.step,
      country: {
        code: context.country.code || null,
        name: context.country.name,
        profileStatus: context.country.profileStatus,
      },
      esco:
        context.esco.status === "ok"
          ? {
              status: "ok",
              matchedOccupation: context.esco.profile.title,
              essentialSkills: context.esco.profile.essentialSkills.length,
              optionalSkills: context.esco.profile.optionalSkills.length,
            }
          : { status: context.esco.status },
      previousSource: context.previousSource,
    },
    prompt,
  });
}