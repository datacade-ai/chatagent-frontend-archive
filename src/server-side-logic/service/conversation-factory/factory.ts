import { ConversationChannel } from "../../models/conversation.repository";
import { BaseConversation } from "./base.conversation";
import { WhatsappConversation } from "./whatsapp-conversation";
import { WidgetConversation } from "./widget.conversation";

export class ConversationChannelFactory {
  static create(channel: ConversationChannel, necsessaryData?: unknown): BaseConversation {
    switch (channel) {

      case ConversationChannel.WHATSAPP:

        if(necsessaryData) {
          const { phoneNumberId, customerPhone } = necsessaryData as { phoneNumberId: string, customerPhone: string };
          if ( ! phoneNumberId || ! customerPhone ) {
            throw new Error("Phone number and customer phone are required");
          }
        }
        
        return new WhatsappConversation( necsessaryData as { phoneNumberId: string, customerPhone: string } );

      case ConversationChannel.WIDGET || ConversationChannel.PLAYGROUND:
        return new WidgetConversation(channel);

      default:
        throw new Error(`Unsupported channel ${channel}`);

    }
  }
}