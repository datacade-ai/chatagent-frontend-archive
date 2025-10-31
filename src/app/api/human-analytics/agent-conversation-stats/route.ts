import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "../../../../../supabase/server";

function isIsoDateString(value: string | null | undefined): boolean {
  if (!value) return false;
  const d = new Date(value);
  return !isNaN(d.getTime());
}

export async function GET(req: NextRequest) {
  try {
    const authClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const organizationId = user?.user_metadata?.organization_id as string | undefined;
    if (!organizationId) {
      return NextResponse.json({ error: "Organization not found" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const p_start_time = searchParams.get("p_start_time");
    const p_end_time = searchParams.get("p_end_time");

    if (!isIsoDateString(p_start_time) || !isIsoDateString(p_end_time)) {
      return NextResponse.json({ error: "Invalid or missing date range" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc("get_agent_conversation_stats", {
      p_start_time,
      p_end_time,
      p_organization_id: organizationId,
    });

    if (error) {
      console.error("[RPC Error:get_agent_conversation_stats]", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: data ?? [] });
  } catch (e: any) {
    console.error("[HumanAnalytics:AgentConversationStats]", e);
    return NextResponse.json({ error: e?.message || "Unexpected error" }, { status: 500 });
  }
}


