import { NextRequest, NextResponse } from "next/server";
import { conversationService } from "@/server-side-logic/service/conversation.service";
import { APISource } from "@/enum/api.channel.enum";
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
        
        const result = await conversationService.changeStatusToHuman(conversationId, APISource.INTERNAL);
        
        return NextResponse.json(result);
    } catch (error: any) {
        console.error("Error in human message API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to send human message" },
            { status: 500 }
        );
    }
}
