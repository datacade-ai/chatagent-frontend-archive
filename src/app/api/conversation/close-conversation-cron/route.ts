import { NextRequest, NextResponse } from "next/server";
import { conversationService } from "@/server-side-logic/service/conversation.service";

export async function POST(request: NextRequest) {
    try {
        const result = await conversationService.closeOpenConversation();
        return NextResponse.json(result);
    } catch (error: any) {
        console.error("Error in human message API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to send human message" },
            { status: 500 }
        );
    }
}
