import { ChatWorkspace } from '../../features/chat/chat-workspace';

export const dynamic = 'force-dynamic';

export default function ConnectPage() {
  return <ChatWorkspace allowOpenConversation />;
}
