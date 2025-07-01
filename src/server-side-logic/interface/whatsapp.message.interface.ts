import { MessageType } from "../service/fast-api.rest-api.service";

export interface WhatsappWebhookMessage {
  phoneNumberId: string;
  customerPhone: string;
  text: string | null;
  messageId: string;
  mediaId: string | null;
  messageType: MessageType;
  mimeType: string | null;
}