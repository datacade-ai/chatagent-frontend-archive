import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../../../../supabase/server';

export async function POST(request: NextRequest) {
    try {
        const { userId } = await request.json();
        const supabase = await createClient();
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 }
            );
        }
        
        const { data, error } = await supabase.from('users').update({
            status: 'offline'
        }).eq('id', userId);
        
        if (error) {
            throw new Error(`Failed to update user status: ${error.message}`);
        }
        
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