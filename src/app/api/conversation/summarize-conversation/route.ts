import { NextRequest, NextResponse } from "next/server";
import { conversationService } from "@/server-side-logic/service/conversation.service";

export async function POST(request: NextRequest) {
    try {
        const { conversationId, threadId } = await request.json()

        if ( ! conversationId || !threadId ) {
            return NextResponse.json(
                { error: "conversationId and threadId are required" },
                { status: 400 }
            );
        }
        await conversationService.summarizeConversation(threadId, conversationId)
        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("Error in summarize conversation API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to summarize conversation" },
            { status: 500 }
        );
    }
}