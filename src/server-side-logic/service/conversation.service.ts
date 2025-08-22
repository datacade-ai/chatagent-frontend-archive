import { SenderDetailType } from "../models/conversation-detail.repository";
import { ConversationDetail } from "../models/conversation-detail.repository";
import { 
    ConversationStatus, 
    CreateConversation, 
    ConversationChannel, 
    ConversationManager, 
    ConversationCloser, 
    ConversationHandoverBy,
    getConversationManager
} from "../models/conversation.repository";
import { fastApiRestApiService} from "./fast-api.rest-api.service";
import { getWhatsappAccountManager } from "../models/whatsapp_account.repository";
import { CreateInstagramCustomer, CreateWhatsappCustomer, Customer, getCustomerManager } from "../models/customer.repository";
import { APISource } from "@/enum/api.channel.enum";
import { getSubscriptionOrganizationManager } from "../models/subscription_organization.repository";
import { BaseConversation } from "./conversation-factory/base.conversation";
import { ConversationChannelFactory } from "./conversation-factory/factory";
import { WidgetMessage } from "../interface/widget.message.interface";
import { getInstagramAccountManager } from "../models/instagram-account.repository";
import { conversationTagService } from "./conversation-tag.service";
import { agentService } from "./agent.service";
import { inngest } from "@/inngest/client";
import { SendEventOutput } from "inngest/types";
import { rpcService } from "../models/rpc.service";

class ConversationService {

    private async sendNotificationToChannel(message: string, channel:ConversationChannel, conversationId: string) {
        const conversationAdapter = ConversationChannelFactory.create(channel)
        await conversationAdapter.sendNotificationToChannel(message, conversationId)
    }

    async summarizeConversation(conversationId: string) {
        const { summary,tags,sentiment } = await fastApiRestApiService.summarizeConversation(conversationId)
        return { summary, tags, sentiment }
    }

    async summarizeAndUpdateConversation(conversationId: string) {
        const conversationManager = getConversationManager();

        const { summary,tags,sentiment } = await this.summarizeConversation(conversationId)
        await conversationTagService.untagAllConversation(conversationId);
        const {organization_id} = await conversationManager.getConversationById(conversationId)
        await Promise.all(tags.map(tag => conversationTagService.tagConversation(conversationId, tag.tagName, tag.subTags, organization_id)))
        await conversationManager.updateConversation(conversationId, { summary, sentiment });
        
        return conversationManager.getConversationById(conversationId)
    }

    async summarizeAndUpdateBulkConversations(agentId: string) {
        const conversationManager = getConversationManager();

        const conversations = await conversationManager.getConversationsByAgentId(agentId)
        let promises = []

        for (const conversation of conversations) {
            promises.push(this.summarizeAndUpdateConversation(conversation.id))

            if (promises.length >= 10) {
                await Promise.all(promises)
                promises = []
            }
        }

        await Promise.all(promises)

        return {
            success: true,
            message: "All conversations have been summarized and updated"
        }
    }

    async initiateConversation(agentId: string, organizationId: string, metadata:object,conversationAdapter: BaseConversation, customerId?: number ) {
        console.log("initiateConversation called at", Date.now())
        let conversationStatus = ConversationStatus.AI
        const subscriptionOrganizationManagerAdmin = getSubscriptionOrganizationManager(true);

        const subscriptionOrganization = await subscriptionOrganizationManagerAdmin.getSubscriptionOrganizationByOrganizationId(organizationId)

        if ( ! subscriptionOrganization ) throw new Error("Subscription for organization not found")

        const agent = await agentService.getAgentDetailsById(agentId)
        console.log("details fetched in initiateConversation at", Date.now())
        const { feature_consumption, feature_capacity } = subscriptionOrganization

        if ( feature_consumption.conversations >= feature_capacity.conversations || ! agent.is_active ) conversationStatus = ConversationStatus.HUMAN

        const createConversation: CreateConversation = {
            agent_id: agentId,
            status: conversationStatus,
            organization_id: organizationId,
            channel: conversationAdapter.channel,
            customer_id: customerId
        }

        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.createConversation(createConversation)
        console.log("conversation created at", Date.now())
        const conversationDetail = await conversationAdapter.processIcomingMessages(conversation,metadata)
        console.log("conversation detail processed at", Date.now())
        return {
            id: conversation.id,
            status: conversation.status,
            message: conversationDetail.message
        }
    }

    async sendMessageToConversation(conversationId: string, conversationAdapter: BaseConversation, metadata:object ) {
        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.getConversationById(conversationId)
        if( ! conversation ) throw new Error("Conversation not found")

        const conversationDetail = await conversationAdapter.processIcomingMessages(conversation,metadata)
        
        if ( conversation.is_followed_up ) {
            await conversationManager.updateConversation(conversationId, { is_followed_up: false, is_followed_up_date: null })
        }

        return conversationDetail;
    }

    async handleWidgetMessage(agentId: string, organizationId: string, message: WidgetMessage, conversationChannel: ConversationChannel, conversationId?: string) {
        try {
            const widgetConversationAdapter = ConversationChannelFactory.create( conversationChannel )
            const widgetMessage: WidgetMessage = { ...message , organizationId }
            await widgetConversationAdapter.mapIncomingPayload(widgetMessage)

            if (!conversationId) {
                const response = await this.initiateConversation(agentId, organizationId, {} , widgetConversationAdapter);
                return response;
            } else {
                const response = await this.sendMessageToConversation(conversationId, widgetConversationAdapter,{});
                return response;
            }
        } catch (error) {
            console.error('Error handling widget message:', error);
            throw error;
        }
    }

    async handleWhatsappMessage( phoneNumberId: string, customerPhone: string, customerName?: string ) {  
        console.log("handleWhatsappMessage called at", Date.now())
        let newCustomer: Customer | null = null
        const customerManager = getCustomerManager(true)
        const whatsappAccountManagerAdmin = getWhatsappAccountManager(true);
        
        const whatsappAccount = await whatsappAccountManagerAdmin.getWhatsappAccountByPhoneNumberId( phoneNumberId )
        const conversationManager = getConversationManager(true);
        const customer = await customerManager.getCustomerByPhoneNumberAndPhoneNumberId(customerPhone, phoneNumberId)
        console.log("fetched all details from the database at", Date.now())
        if ( ! whatsappAccount ) throw new Error("Whatsapp account not  found")

        const { agent_id, organization_id } = whatsappAccount
        if ( ! customer ) {
            
            const createCustomer: CreateWhatsappCustomer = {
                whatsapp_phone_number: customerPhone,
                whatsapp_phone_number_id: phoneNumberId,
                name: customerName
            }

            newCustomer = await customerManager.createCustomer(createCustomer)
        } else if (customerName && (!customer.name || customer.name.trim() === '')) {
            // Update existing customer's name if it's missing and we have a name from WhatsApp
            await customerManager.update({ id: customer.id }, { name: customerName })
            customer.name = customerName // Update the local object to reflect the change
        }
        console.log("customer details updated at", Date.now())
        const customerId = newCustomer ? newCustomer.id : customer.id
        const conversation = await conversationManager.getConversationByCustomerId(customerId)
        const whatsappConversationAdapter = ConversationChannelFactory.create(ConversationChannel.WHATSAPP, { phoneNumberId, customerPhone })
        await whatsappConversationAdapter.mapIncomingPayload()
        console.log("whatsapp conversation adapter mapped at", Date.now())
        if ( ! conversation ) {
            await this.initiateConversation(agent_id, organization_id,{phone_number:customerPhone}, whatsappConversationAdapter,customerId )
            return
        }
        console.log("conversation initiated at", Date.now())
        await this.sendMessageToConversation(conversation.id, whatsappConversationAdapter,{phone_number:customerPhone})
        console.log("message sent to conversation at", Date.now())
    }

    async handleInstagramMessage( instagramAccountId: string, senderId: string ) {
        let newCustomer: Customer | null = null
        const customerManager = getCustomerManager(true)
        const instagramAccountManagerAdmin = getInstagramAccountManager(true);    

        const instagramAccount = await instagramAccountManagerAdmin.getInstagramAccountByAccountId( instagramAccountId )  
        const customer = await customerManager.getCustomerByInstagramAccountId(senderId)
        const conversationManager = getConversationManager(true);
        if ( ! instagramAccount ) throw new Error("Instagram account not found")

        const { agent_id, organization_id } = instagramAccount

        if ( ! customer ) {
            const createCustomer: CreateInstagramCustomer = {
                instagram_account_id: senderId
            }

            newCustomer = await customerManager.createCustomer(createCustomer)
        }

        const customerId = newCustomer ? newCustomer.id : customer.id
        const conversation = await conversationManager.getConversationByCustomerId(customerId)
        const instagramConversationAdapter = ConversationChannelFactory.create(ConversationChannel.INSTAGRAM, { instagramAccountId, senderId })
        await instagramConversationAdapter.mapIncomingPayload()
        
        if ( ! conversation ) {
            await this.initiateConversation(agent_id, organization_id, {instagram_account_id:senderId}, instagramConversationAdapter,customerId )
            return
        }

        await this.sendMessageToConversation(conversation.id, instagramConversationAdapter,{instagram_account_id:senderId})
    }
        
    async sendHumanMessageToConversation(conversationId: string, message: string) {
        const conversationManager = getConversationManager();
        const conversation = await conversationManager.getConversationById(conversationId)
        
        if( ! conversation ) throw new Error("Conversation not found")
        
        const { organization_id, status,channel} = conversation

        if (status !== ConversationStatus.HUMAN) throw new Error("Conversation is not a human conversation")

        const createHumanConversationDetail: ConversationDetail = {
            conversation_id: conversationId,
            message: message,
            sender_type: SenderDetailType.HUMAN,
            organization_id: organization_id,
        }

        const conversationAdapter = ConversationChannelFactory.create(channel)
        await conversationAdapter.sendMessageToChannel(createHumanConversationDetail)

        return createHumanConversationDetail
    }

    async changeStatusToHuman(conversationId: string, apiChannel:APISource ) {
        let manager:ConversationManager = getConversationManager();
        let handedoffBy:ConversationHandoverBy = ConversationHandoverBy.AI

        if ( apiChannel === APISource.INTERNAL ) {
            manager = getConversationManager(true);
            handedoffBy = ConversationHandoverBy.AI
        } 

        else if ( apiChannel === APISource.USER ) {
            manager = getConversationManager();
            handedoffBy = ConversationHandoverBy.HUMAN
        }

        const conversation = await manager.getConversationById(conversationId) 

        if( ! conversation ) throw new Error("Conversation not found")

        const { status, channel } = conversation

        if (status !== ConversationStatus.AI) throw new Error("Conversation is not an AI conversation")
        
        const summary = await this.summarizeConversation(conversationId)
        await Promise.all([
            manager.updateConversation(conversationId, { status: ConversationStatus.HUMAN, summary: summary.summary, sentiment: summary.sentiment, handoff_by: handedoffBy, handoff_at: new Date()  }),
            this.sendNotificationToChannel( "Conversation is being handed off to a human", channel, conversationId),
            ...summary.tags.map(tag => conversationTagService.tagConversation(conversationId, tag.tagName, tag.subTags, conversation.organization_id))
        ])

        return conversation
    }

    async changeConversationResolution(conversationId: string, isClosed: boolean, apiChannel: APISource ) {
        let manager:ConversationManager = getConversationManager();
        let closedBy:ConversationCloser = ConversationCloser.AI

        if ( apiChannel === APISource.INTERNAL ) {
            manager = getConversationManager(true);
            closedBy = ConversationCloser.AI
        } 

        else if ( apiChannel === APISource.USER ) {
            manager = getConversationManager();
            closedBy = ConversationCloser.HUMAN
        }

        else if ( apiChannel === APISource.CRON ) {
            manager = getConversationManager(true);
            closedBy = ConversationCloser.MAX_TIME_REACHED
        }

        const conversation = await manager.getConversationById(conversationId) 

        if( ! conversation ) throw new Error("Conversation not found")

        const { is_closed, channel } = conversation

        if ( is_closed === isClosed) throw new Error(`Conversation is already ${ isClosed ? "open" : "closed" }`)
       
        const summary = await this.summarizeConversation(conversationId)
        await Promise.all([
            manager.updateConversation(conversationId, { is_closed: isClosed, summary: summary.summary, sentiment: summary.sentiment, closed_by: closedBy, closed_at: new Date() }),
            this.sendNotificationToChannel( `Conversation is ${isClosed ? "now closed" : "now open"}`, channel, conversationId ),
            ...summary.tags.map(tag => conversationTagService.tagConversation(conversationId, tag.tagName, tag.subTags, conversation.organization_id))
        ])

        if ( ! isClosed ) return conversation

        return conversation
    }

    async closeOpenConversation() {
        const openConversations = await rpcService.getConversationsToClose()

        const closeConversationPromises:Promise<SendEventOutput<{id:string}>>[] = []
        const followUpConversationPromises:Promise<SendEventOutput<{id:string}>>[] = []
                
        for (const conversation of openConversations) {

            const { id, is_followed_up:isFollowedUp, is_followed_up_date:isFollowedUpDate } = conversation

            try {

                if ( ! isFollowedUp ) {

                    console.log("conversation at the cron job ->", conversation)

                    followUpConversationPromises.push( inngest.send({
                        name: 'conversation/follow-up',
                        data: {
                            conversationId: id
                        }
                    }) )

                    continue
                }

                const twentyMinutesAgoUTC = new Date(Date.now() - 1000 * 60 * 20)
                const followedUpDate = new Date(isFollowedUpDate)
   
             
                if ( isFollowedUp && followedUpDate < twentyMinutesAgoUTC ) {

                    closeConversationPromises.push( inngest.send({
                        name: 'conversation/close',
                        data: {
                            conversationId: conversation.id
                        }
                    }) )

                }
            
            } catch (error) {
                continue
            }
        }

        await Promise.all(closeConversationPromises)
        await Promise.all(followUpConversationPromises)

        return {
            success: true,
            message: "All open conversations have been closed"
        }
    }
    
    async sendNotificationToConversation(conversationId: string, message: string) {
        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.getConversationById(conversationId)

        if ( ! conversation ) throw new Error("Conversation not found")

        const { channel } = conversation

        await this.sendNotificationToChannel(message, channel, conversationId)
    }


    async getAiConversationsByAgentId(agentId: string) {
        const conversationManager = getConversationManager(true);
        return conversationManager.getOpenAiConversationsByAgentId(agentId)
    }

    async sendFollowUpMessageToConversation(conversationId: string) {
        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.getConversationById(conversationId)

        if ( ! conversation ) throw new Error("Conversation not found")
        
        if ( conversation.is_followed_up ) throw new Error("Conversation is already followed up")

        const { channel } = conversation

        const followUpMessageResponse = await fastApiRestApiService.getFollowUpMessages(conversationId) as { followUpMessage: string }
        const followUpMessage = followUpMessageResponse.followUpMessage
        await Promise.all([
            conversationManager.updateConversation(conversationId, { is_followed_up: true, is_followed_up_date: new Date() }),
            this.sendNotificationToChannel(followUpMessage , channel, conversationId)
        ])
    }
}

export const conversationService = new ConversationService();