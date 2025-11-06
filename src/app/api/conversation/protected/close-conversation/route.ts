import { NextRequest, NextResponse } from "next/server";
import { conversationService } from "@/server-side-logic/service/conversation.service";
import { APISource } from "@/enum/api.channel.enum";

export async function POST(request: NextRequest) {
    try {
        const { conversationId, isClosed } = await request.json()

        if (!conversationId || typeof isClosed === "undefined") {
            return NextResponse.json(
                { error: "conversationId and isClosed are required" },
                { status: 400 }
            );
        }

        const protocol = request.headers.get("x-forwarded-proto") || "https";
        const host = request.headers.get("host");
        if (!host) {
            return NextResponse.json({ error: "Missing host header" }, { status: 500 });
        }

        const baseUrl = `${protocol}://${host}`;
        const url = `${baseUrl}/api/conversation/internal/close-conversation`;

        const forwardedHeaders: Record<string, string> = {};
        
        request.headers.forEach((value, key) => {
            if (key.toLowerCase() !== 'content-length') {
                forwardedHeaders[key] = value;
            }
        });
        
        forwardedHeaders["content-type"] = "application/json";
        forwardedHeaders["api-key"] = process.env.INTERNAL_API_KEY || "";
       
        const response = await fetch(url, {
            method: "POST",
            headers: forwardedHeaders,
            body: JSON.stringify({ conversationId, isClosed, isHuman: true })
        })

        if (!response.ok) {
            return NextResponse.json({ error: "Failed to close conversation" }, { status: 500 });
        }

        console.log("INTERNAL CLOSE CONVERSATION DONE")
        return NextResponse.json({ queued: true }, { status: 202 });
    } catch (error: any) {
        console.error("Error in human message API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to send human message" },
            { status: 500 }
        );
    }
}