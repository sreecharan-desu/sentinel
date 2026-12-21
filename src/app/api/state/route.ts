import { NextResponse } from "next/server";
import { loadCollectors, listSnapshots, loadHeals } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({
      collectors: loadCollectors(),
      snapshots: listSnapshots().slice(0, 40),
      heals: loadHeals().slice(0, 40),
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load dashboard state";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
