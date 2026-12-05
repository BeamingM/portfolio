import { NextRequest, NextResponse } from "next/server";
import { getBoothSession } from "@/utils/boothStore";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cleanCode = (code || "").trim().toLowerCase();

  if (!/^(?:[a-z0-9]{4,8}|[a-f0-9]{32}(?:[a-f0-9]{32})?)$/.test(cleanCode)) {
    return NextResponse.json(
      { ok: false, pending: false, error: "Invalid code" },
      { status: 400 }
    );
  }

  const session = await getBoothSession(cleanCode);
  if (!session) {
    return NextResponse.json(
      { ok: false, pending: true },
      {
        status: 404,
        headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow, noarchive, noimageindex" },
      }
    );
  }

  return NextResponse.json(
    { ok: true, session },
    {
      status: 200,
      headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow, noarchive, noimageindex" },
    }
  );
}
