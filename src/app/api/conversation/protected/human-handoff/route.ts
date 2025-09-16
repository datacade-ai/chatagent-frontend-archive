import { NextRequest, NextResponse } from "next/server";
import { conversationService } from "@/server-side-logic/service/conversation.service";
import { APISource } from "@/enum/api.channel.enum";
import { createClient } from "../../../../../../supabase/server";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { conversationId } = body;

        if (!conversationId) {
            return NextResponse.json(
                { error: "Conversation ID is required" },
                { status: 400 }
            );
        }

        // Get current user ID from session
        const supabase = await createClient();
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            return NextResponse.json(
                { error: "Authentication required" },
                { status: 401 }
            );
        }

        const userId = session.user.id;
        
        const result = await conversationService.changeStatusToHuman( conversationId, APISource.USER, userId );
        
        return NextResponse.json(result);
    } catch (error: any) {
        console.error("Error in human handoff API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to handoff to human" },
            { status: 500 }
        );
    }
}
