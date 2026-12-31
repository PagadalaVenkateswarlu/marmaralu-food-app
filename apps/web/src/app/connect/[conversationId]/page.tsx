import { ChatWorkspace } from '../../../features/chat/chat-workspace';

export const dynamic = 'force-dynamic';

export default async function ConversationDeepLinkPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  return <ChatWorkspace conversationId={conversationId} />;
}
