import { NextRequest, NextResponse } from "next/server";
import { getBoothSession, isValidBoothCode } from "@/utils/boothStore";

export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive, noimageindex",
  "Referrer-Policy": "no-referrer",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  if (!isValidBoothCode(code)) {
    return NextResponse.json(
      { ok: false, pending: false, error: "Invalid code" },
      { status: 400, headers }
    );
  }

  try {
    const session = await getBoothSession(code);
    if (!session) {
      return NextResponse.json({ ok: false, pending: true }, { status: 404, headers });
    }
    return NextResponse.json({ ok: true, session }, { headers });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to load photo session" },
      { status: 503, headers }
    );
  }
}
