import { NextRequest, NextResponse } from "next/server";
import { conversationHandoffService } from "@/server-side-logic/service/conversation-handoff.service";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { conversationId, toUserId, fromUserId } = body;

        if (! conversationId || !toUserId ) {
            return NextResponse.json(
                { error: "Conversation ID is required" },
                { status: 400 }
            );
        }
        
        const result = await conversationHandoffService.tranferConversation( conversationId, toUserId, fromUserId );
        
        return NextResponse.json(result);
    } catch (error: any) {
        console.error("Error in human handoff API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to handoff to human" },
            { status: 500 }
        );
    }
}
