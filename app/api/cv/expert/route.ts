import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { handleExpertRequest } from "@/lib/AI/expert/handleExpert";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // The tier decides which model is used
  const result = await handleExpertRequest({
    userId: session.user.id,
    tier: session.user.tier ?? "free",
    body,
  });
  return NextResponse.json(result.body, { status: result.status });
}