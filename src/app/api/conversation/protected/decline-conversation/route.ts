import { NextRequest, NextResponse } from 'next/server';
import { conversationHandoffService } from '@/server-side-logic/service/conversation-handoff.service';

export async function POST(request: NextRequest) {
    try {
        const { userId, conversationId } = await request.json();
        
        if (!userId || !conversationId) {
            return NextResponse.json(
                { error: "userId and conversationId are required" },
                { status: 400 }
            );
        }

        await conversationHandoffService.declineConversation(conversationId, userId);

        return NextResponse.json({ 
            success: true, 
            message: 'User status updated to offline' 
        });
        
    } catch (error: any) {
        console.error('Error in decline conversation API:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to decline conversation' },
            { status: 500 }
        );
    }
}