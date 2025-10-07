import { NextRequest, NextResponse } from "next/server";
import { getConversationManager } from "@/server-side-logic/models/conversation.repository";
import { createClient } from "../../../../../supabase/server";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { conversationId, userId } = body;

        if (!conversationId || !userId) {
            return NextResponse.json(
                { error: "Conversation ID and User ID are required" },
                { status: 400 }
            );
        }

        const supabase = await createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json(
                { error: "Authentication required" },
                { status: 401 }
            );
        }

        const { data: userData, error: userError } = await supabase
            .from("users")
            .select("role, organization_id")
            .eq("user_id", user.id)
            .single();

        if (userError || !userData) {
            return NextResponse.json(
                { error: "User data not found" },
                { status: 403 }
            );
        }

        if (!['owner', 'admin'].includes(userData.role)) {
            return NextResponse.json(
                { error: "You do not have permission to assign conversations" },
                { status: 403 }
            );
        }

        const conversationManager = getConversationManager(true);

        const conversation = await conversationManager.getConversationById(conversationId, false);

        if (!conversation) {
            return NextResponse.json(
                { error: "Conversation not found" },
                { status: 404 }
            );
        }

        if (conversation.organization_id !== userData.organization_id) {
            return NextResponse.json(
                { error: "Conversation does not belong to your organization" },
                { status: 403 }
            );
        }

        if (conversation.handed_off_to) {
            return NextResponse.json(
                { error: "Conversation is already assigned" },
                { status: 400 }
            );
        }

        const { data: targetUser, error: targetUserError } = await supabase
            .from("users")
            .select("user_id, organization_id")
            .eq("user_id", userId)
            .single();

        if (targetUserError || !targetUser) {
            return NextResponse.json(
                { error: "Target user not found" },
                { status: 404 }
            );
        }

        if (targetUser.organization_id !== userData.organization_id) {
            return NextResponse.json(
                { error: "Target user does not belong to your organization" },
                { status: 403 }
            );
        }

        const currentCount = await conversationManager.getUserHandedOffCount(userId);

        await Promise.all([
            conversationManager.updateConversation(conversationId, {
                handed_off_to: userId
            }),
            conversationManager.updateUserHandedOffCount(userId, currentCount + 1)
        ]);

        return NextResponse.json({
            success: true,
            message: "Conversation assigned successfully"
        });
    } catch (error: any) {
        console.error("Error in assign user API:", error);
        return NextResponse.json(
            { error: error.message || "Failed to assign conversation" },
            { status: 500 }
        );
    }
}

