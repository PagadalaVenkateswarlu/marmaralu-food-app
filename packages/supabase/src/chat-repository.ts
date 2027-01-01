import { z } from 'zod';
import { LanguageCodeSchema } from '@maramaralu/domain';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types.ts';

const Identifier = z.string().uuid();
const Language = LanguageCodeSchema;

export interface ChatMessageView {
  id: string;
  conversationId: string;
  senderId: string;
  originalLanguage: z.infer<typeof Language>;
  originalText: string;
  createdAt: string;
  translations: Array<{
    targetLanguage: z.infer<typeof Language>;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    translatedText: string | null;
  }>;
}

export interface ConversationView {
  id: string;
  shopId: string;
  customerId: string;
  orderId: string | null;
  status: 'open' | 'reported' | 'closed';
  assignedStaffId: string | null;
  subject: string | null;
  updatedAt: string;
  unreadCount: number;
}

export function getChatRealtimePayloadKey(
  conversationId: string,
  messageId: string,
  commitTimestamp: string,
): string {
  return `chat:${conversationId}:${messageId}:${commitTimestamp}`;
}

export async function openSupportConversation(
  client: SupabaseClient<Database>,
  input: {
    shopId: string;
    orderId?: string;
    originalText: string;
    originalLanguage: z.infer<typeof Language>;
  },
): Promise<string> {
  const valid = z
    .object({
      shopId: Identifier,
      orderId: Identifier.optional(),
      originalText: z.string().trim().min(1).max(10000),
      originalLanguage: Language,
    })
    .parse(input);
  const { data, error } = await client.rpc('open_support_conversation', {
    p_shop_id: valid.shopId,
    p_order_id: valid.orderId ?? null,
    p_original_text: valid.originalText,
    p_original_language: valid.originalLanguage,
    p_idempotency_key: crypto.randomUUID(),
  });
  if (error) throw error;
  return Identifier.parse(data);
}

export async function sendConversationMessage(
  client: SupabaseClient<Database>,
  conversationId: string,
  originalText: string,
  originalLanguage: z.infer<typeof Language>,
  idempotencyKey?: string,
): Promise<string> {
  const valid = z
    .object({
      conversationId: Identifier,
      originalText: z.string().trim().min(1).max(10000),
      originalLanguage: Language,
      idempotencyKey: Identifier.optional(),
    })
    .parse({
      conversationId,
      originalText,
      originalLanguage,
      idempotencyKey,
    });
  const { data, error } = await client.rpc('send_conversation_message', {
    p_conversation_id: valid.conversationId,
    p_original_text: valid.originalText,
    p_original_language: valid.originalLanguage,
    p_idempotency_key: valid.idempotencyKey ?? crypto.randomUUID(),
  });
  if (error) throw error;
  return Identifier.parse(data);
}

export async function markConversationRead(
  client: SupabaseClient<Database>,
  conversationId: string,
): Promise<void> {
  const validId = Identifier.parse(conversationId);
  const { error } = await client.rpc('mark_conversation_read', {
    p_conversation_id: validId,
  });
  if (error) throw error;
}

export async function getConversationUnreadCount(
  client: SupabaseClient<Database>,
  conversationId: string,
): Promise<number> {
  const validId = Identifier.parse(conversationId);
  const { data, error } = await client.rpc('get_conversation_unread_count', {
    p_conversation_id: validId,
  });
  if (error) throw error;
  return z.number().int().nonnegative().parse(data);
}

export async function listMyConversations(
  client: SupabaseClient<Database>,
  limit = 50,
): Promise<ConversationView[]> {
  const validLimit = z.number().int().min(1).max(100).parse(limit);
  const { data, error } = await client
    .from('conversations')
    .select(
      'id, shop_id, customer_id, order_id, status, assigned_staff_id, subject, updated_at',
    )
    .order('updated_at', { ascending: false })
    .limit(validLimit);
  if (error) throw error;

  const conversations: ConversationView[] = [];
  for (const row of data ?? []) {
    const unreadCount = await getConversationUnreadCount(client, row.id);
    conversations.push({
      id: row.id,
      shopId: row.shop_id,
      customerId: row.customer_id,
      orderId: row.order_id,
      status: row.status,
      assignedStaffId: row.assigned_staff_id,
      subject: row.subject,
      updatedAt: row.updated_at,
      unreadCount,
    });
  }
  return conversations;
}

export async function getConversationMessages(
  client: SupabaseClient<Database>,
  conversationId: string,
): Promise<ChatMessageView[]> {
  const validId = Identifier.parse(conversationId);
  const [{ data: messageRows, error: messageError }, { data: translationRows, error: translationError }] =
    await Promise.all([
      client
        .from('chat_messages')
        .select(
          'id, conversation_id, sender_id, original_language, original_text, created_at',
        )
        .eq('conversation_id', validId)
        .order('created_at', { ascending: true })
        .limit(1000),
      client
        .from('message_translations')
        .select(
          'message_id, target_language, status, translated_text',
        )
        .eq('conversation_id', validId),
    ]);
  if (messageError) throw messageError;
  if (translationError) throw translationError;

  const translationsByMessage = new Map<string, ChatMessageView['translations']>();
  for (const translation of translationRows ?? []) {
    const current = translationsByMessage.get(translation.message_id) ?? [];
    current.push({
      targetLanguage: translation.target_language,
      status: translation.status,
      translatedText: translation.translated_text,
    });
    translationsByMessage.set(translation.message_id, current);
  }

  return (messageRows ?? []).map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    originalLanguage: row.original_language,
    originalText: row.original_text,
    createdAt: row.created_at,
    translations: translationsByMessage.get(row.id) ?? [],
  }));
}
