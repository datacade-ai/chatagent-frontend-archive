import { Conversation, ConversationChannel, ConversationStatus } from "../../models/conversation.repository";
import { ConversationDetail, SenderDetailType, getConversationDetailManager } from "../../models/conversation-detail.repository";
import { SupabaseEvent, supabaseChannels } from "../../models/supabase.channels";
import { fastApiRestApiService, Message, ToolUsed } from "../fast-api.rest-api.service";
import { getConversationDetailToolCallManager } from "../../models/conversation_detail_tool_call.repository";
import { ConversationDetailToolCall } from "../../models/conversation_detail_tool_call.repository";
import { createClient } from "../../../../supabase/server";

// Phone number formatting interfaces
interface PhoneNumberFormatRules {
  includePlusPrefix: boolean;
  includeCountryCode: boolean;
  groupingStrategy: string;
  separator: string;
  defaultGroupSize?: number;
}

interface PhoneNumberFormatConfig {
  presetId: string;
  presetName: string;
  formattingRules: PhoneNumberFormatRules;
  sample: string;
}

interface ConversationMetadata {
  phone_number?: string;
  [key: string]: any;
}

export abstract class BaseConversation {
    constructor(public readonly channel: ConversationChannel) {}

    abstract messages: Message[];

    abstract mapIncomingPayload(raw?: unknown): Promise<void>;
    abstract processIcomingMessages(conversation:Conversation,metadata:ConversationMetadata): Promise<ConversationDetail>;
    abstract sendMessageToChannel(detail: ConversationDetail): Promise<void>;
    abstract sendNotificationToChannel(text: string, conversationId: string): Promise<void>;
    abstract sendHumanMessageToChannel(detail: ConversationDetail): Promise<void>;

    /**
     * Fetch phone number formatting configuration from integrations table
     */
    protected async getPhoneNumberFormatConfig(agentId: string): Promise<PhoneNumberFormatConfig | null> {
        try {
            const supabase = await createClient();

            const { data, error } = await supabase
                .from('integration')
                .select('metadata')
                .eq('agent_id', agentId)
                .eq('type', 'custom')
                .single();

            if (error || !data?.metadata) {
                console.log(`No phone number formatting config found for agent ${agentId}`);
                return null;
            }

            const phoneNumberFormat = (data.metadata as any)?.phoneNumberFormat;
            if (!phoneNumberFormat) {
                console.log(`No phoneNumberFormat found in metadata for agent ${agentId}`);
                return null;
            }

            return phoneNumberFormat as PhoneNumberFormatConfig;
        } catch (error) {
            console.error(`Error fetching phone number format config for agent ${agentId}:`, error);
            return null;
        }
    }

    /**
     * Format phone number using the configuration rules
     */
    protected formatPhoneNumber(rawNumber: string, rules: PhoneNumberFormatRules): string {
        try {
            if (!rawNumber || rawNumber.length < 7) {
                console.warn(`Invalid phone number format: ${rawNumber}`);
                return rawNumber;
            }

            // Parse country code and national number
            const { countryCode, nationalNumber } = this.parsePhoneNumber(rawNumber);

            if (!countryCode || !nationalNumber) {
                console.warn(`Could not parse phone number: ${rawNumber}`);
                return rawNumber;
            }

            let formatted = "";

            // Apply plus prefix if required
            if (rules.includePlusPrefix) {
                formatted += "+";
            }

            // Include country code if required
            if (rules.includeCountryCode) {
                formatted += countryCode;
            }

            // Apply grouping strategy
            switch (rules.groupingStrategy) {
                case "international_groups":
                    formatted += rules.separator;
                    formatted += this.applyInternationalGrouping(nationalNumber, rules.defaultGroupSize || 3, rules.separator);
                    break;
                case "none":
                default:
                    formatted += nationalNumber;
                    break;
            }

            return formatted;
        } catch (error) {
            console.error(`Error formatting phone number ${rawNumber}:`, error);
            return rawNumber;
        }
    }

    /**
     * Parse raw phone number into country code and national number
     */
    private parsePhoneNumber(rawNumber: string): { countryCode: string; nationalNumber: string } {
        // Try different country code lengths (most common first)
        const possibleLengths = [2, 1, 3, 4]; // Most countries are 2 digits

        for (const length of possibleLengths) {
            const potentialCode = rawNumber.substring(0, length);
            const potentialNational = rawNumber.substring(length);

            // Basic REDACTED
            if (potentialCode.length >= 1 && potentialCode.length <= 4 &&
                potentialNational.length >= 6 && potentialNational.length <= 12 &&
                /^\d+$/.test(potentialCode) && /^\d+$/.test(potentialNational)) {

                return {
                    countryCode: potentialCode,
                    nationalNumber: potentialNational
                };
            }
        }

        // Fallback: assume 2-digit country code
        return {
            countryCode: rawNumber.substring(0, 2),
            nationalNumber: rawNumber.substring(2)
        };
    }

    /**
     * Apply international grouping (e.g., 0000000000 -> 321 321 321)
     */
    private applyInternationalGrouping(nationalNumber: string, groupSize: number, separator: string): string {
        const groups = [];
        let remaining = nationalNumber;

        while (remaining.length > 0) {
            const chunkSize = Math.min(groupSize, remaining.length);
            groups.push(remaining.substring(0, chunkSize));
            remaining = remaining.substring(chunkSize);
        }

        return groups.join(separator);
    }

    /**
     * Main method to format phone number with fallback
     */
    public async formatPhoneNumberForAgent(rawNumber: string, agentId: string): Promise<string> {
        try {
            const config = await this.getPhoneNumberFormatConfig(agentId);

            if (!config) {
                console.log(`No formatting config found for agent ${agentId}, using original: ${rawNumber}`);
                return rawNumber;
            }

            const formatted = this.formatPhoneNumber(rawNumber, config.formattingRules);

            if (!formatted || formatted.length < 7) {
                console.warn(`Formatting failed for ${rawNumber}, using original`);
                return rawNumber;
            }

            console.log(`Formatted phone number ${rawNumber} -> ${formatted} using ${config.presetId}`);
            return formatted;

        } catch (error) {
            console.error(`Error in formatPhoneNumberForAgent for ${rawNumber}:`, error);
            return rawNumber; // Always fallback to original
        }
    }

    async saveConversationDetail(detail: ConversationDetail, tools_used?: ToolUsed[], sources?: string[] ) {
      const conversationDetailManagerAdmin = getConversationDetailManager(true)
      const conversationDetail = await conversationDetailManagerAdmin.createConversationDetail(detail)

      if (  detail.sender_type === SenderDetailType.AI && tools_used?.length ) {
        await this.createConversationDetailToolCalls( conversationDetail.id as number, tools_used, sources );
      }

      return conversationDetail
    }
  
    protected async saveAndBroadcast(detail: ConversationDetail, tools_used?: ToolUsed[], sources?: string[] ) {
      const conversationDetail = await this.saveConversationDetail(detail, tools_used, sources)
      await supabaseChannels.sendMessageToChannels( detail.conversation_id, conversationDetail, SupabaseEvent.NEW_MESSAGE)
      return conversationDetail
    }
  
    private async createConversationDetailToolCalls( conversationDetailId: number,tools: ToolUsed[], sources: string[] = [] ) {
      const conversationDetailToolCallManagerAdmin = getConversationDetailToolCallManager(true)
    
      const rows: ConversationDetailToolCall[] = tools.map((t) => ({
        conversation_detail_id: conversationDetailId,
        tool_name: t.name || "Tool",
        request: t.request,
        response: t.response,
        sources: sources
      }));

      await conversationDetailToolCallManagerAdmin.createConversationDetailToolCalls( rows );
    }
  
    protected async forwardMessagesToAI(agentId: string,messages: Message[],metadata:object, conversationId: string ) {
      return fastApiRestApiService.forwardMessageToAI(agentId,messages,metadata,conversationId);
    }

    async processIncomingMessages( conversation: Conversation): Promise<ConversationDetail> {
      let detail:ConversationDetail | null = null
      const conversationId = conversation.id;  

      for (const m of this.messages) {

       const savedDetail = {
          conversation_id: conversationId,
          message: m.text,
          sender_type: SenderDetailType.USER,
          organization_id: conversation.organization_id,
          message_type: m.messageType,
          file_url: m.metadata?.fileUrl,
        };

        detail = await this.saveAndBroadcast(savedDetail);

      }

      return detail as ConversationDetail;
    }

    async trasnferMessagesToAI( conversation: Conversation, agentId: string, metadata:object = {} ) {
      if (conversation.status !== ConversationStatus.AI) return null;
      
      const conversationId = conversation.id;
      const aiCallStart = Date.now()
      const ai = await this.forwardMessagesToAI( agentId,this.messages, metadata, conversationId);
      const aiCallEnd = Date.now()
      console.log("AI call took", aiCallEnd - aiCallStart, "ms")
  
      const aiDetail: ConversationDetail = {
        conversation_id: conversationId,
        message: ai.message,
        sender_type: SenderDetailType.AI,
        organization_id: conversation.organization_id,
        request_tokens: ai.usage.request_tokens,
        response_tokens: ai.usage.response_tokens,
        cached_tokens: ai.usage?.details?.cached_tokens || 0,
        no_of_requests: ai.usage.requests
      };
      console.log("Saving and broadcasting AI response at", Date.now())
      const savedDetail = await this.saveAndBroadcast(aiDetail, ai.tools_used, ai.sources);
      console.log("AI response saved and broadcasted at", Date.now())
      return savedDetail;
    }

  }