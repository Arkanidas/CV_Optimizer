import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ESCO_VERSION, fetchOccupation, isRecord } from "@/lib/AI/expert/esco/client";
import { getEscoOccupationProfile } from "@/lib/AI/expert/esco/occupationProfile";

// A look at what ESCO returns for a role.
//   /api/cv/expert/esco?title=Full Stack Developer
//   /api/cv/expert/esco?title=Full Stack Developer&debug=1   (also shows the raw shape)
// For development only. It is switched off in production.
export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const title = (searchParams.get("title") ?? "").slice(0, 100);
  const requestedLanguage = searchParams.get("lang") ?? "";
  const language = /^[a-z]{2}$/.test(requestedLanguage) ? requestedLanguage : "en";

  if (title.trim().length < 2) {
    return NextResponse.json({ error: "Give a role in ?title=" }, { status: 400 });
  }

  const lookup = await getEscoOccupationProfile(title, language);

  if (searchParams.get("debug") !== "1" || lookup.status !== "ok") {
    return NextResponse.json({ version: ESCO_VERSION, lookup });
  }

  // The raw shape: which fields ESCO really sends. Use it if skills come back empty.
  const raw = await fetchOccupation(lookup.profile.uri, language);
  const links = raw && isRecord(raw._links) ? raw._links : {};
  const embedded = raw && isRecord(raw._embedded) ? raw._embedded : {};
  const firstEssential = Array.isArray(links.hasEssentialSkill) ? links.hasEssentialSkill[0] : undefined;

  return NextResponse.json({
    version: ESCO_VERSION,
    lookup,
    counts: {
      essentialSkills: lookup.profile.essentialSkills.length,
      optionalSkills: lookup.profile.optionalSkills.length,
    },
    rawShape: {
      topLevelKeys: raw ? Object.keys(raw) : [],
      linkKeys: Object.keys(links),
      embeddedKeys: Object.keys(embedded),
      firstEssentialSkillLink: firstEssential ?? null,
    },
  });
}