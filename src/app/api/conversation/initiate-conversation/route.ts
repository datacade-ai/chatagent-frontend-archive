import { NextRequest, NextResponse } from "next/server";
import { conversationService } from "@/server-side-logic/service/conversation.service";
import { ConversationChannel } from "@/server-side-logic/models/conversation.repository";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { agentId, organizationId, message } = body;

        if (!agentId || !organizationId || !message) {
            return NextResponse.json(
                { error: "Agent ID, organization ID, and message are required" },
                { status: 400 }
            );
        }

        const result = await conversationService.initiateConversation(agentId, organizationId, message, ConversationChannel.WIDGET, {});
        
        return NextResponse.json(result);
    } catch (error: any) {
        console.error("Error in initiate conversation API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to initiate conversation" },
            { status: 500 }
        );
    }
}