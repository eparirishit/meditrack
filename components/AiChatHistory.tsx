'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { IconButton } from '@astryxdesign/core/IconButton';
import { List, ListItem } from '@astryxdesign/core/List';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { openSavedChat, removeSavedChat, subscribeToChatHistory, type ChatSummary, type SavedChat } from '@/lib/ai-chat-store';

interface AiChatHistoryProps {
  userId: string;
  activeChatId?: string;
  onClose: () => void;
  onOpenChat: (chat: SavedChat) => void;
  onDeleteChat: (chatId: string) => void;
}

export default function AiChatHistory({ userId, activeChatId, onClose, onOpenChat, onDeleteChat }: AiChatHistoryProps) {
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => subscribeToChatHistory(userId, setChats, () => setLoadFailed(true)), [userId, attempt]);

  async function open(chatId: string) {
    setBusy(true);
    setError(null);
    try {
      onOpenChat(await openSavedChat(userId, chatId));
    } catch {
      setError('Could not open this chat. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    setBusy(true);
    setError(null);
    try {
      await removeSavedChat(userId, deleteTarget);
      onDeleteChat(deleteTarget);
    } catch {
      setError('Could not delete this chat. Try again.');
    } finally {
      setDeleteTarget(null);
      setBusy(false);
    }
  }

  function handleClose(isOpen: boolean) {
    if (!isOpen && !busy) onClose();
  }

  return (
    <>
      <Drawer isOpen onOpenChange={handleClose} label="Chat history" experimental={{ isFullWidthOnMobile: true }}>
        <DrawerHeader
          title="Chat history"
          subtitle="Chats stay saved to your account until you delete them."
          onOpenChange={handleClose}
          hasDivider
        />
        <VStack gap={2} paddingBlockStart={3} aria-busy={busy}>
          {error && <Banner status="error" title={error} />}
          {loadFailed ? (
            <EmptyState isCompact title="Could not load chat history" actions={
              <Button label="Retry" variant="secondary" onClick={() => {
                setLoadFailed(false);
                setAttempt((value) => value + 1);
              }} />
            } />
          ) : !chats ? <Text role="status">Loading chats…</Text> : chats.length === 0 ? (
            <EmptyState isCompact title="No saved chats" description="Start a chat to see it here." />
          ) : (
            <List aria-label="Saved chats" edge="flush" hasDividers>
              {chats.map(({ id, title, updatedAt }) => (
                <ListItem
                  key={id}
                  label={<Text className="wrap-anywhere" weight="semibold">{title}</Text>}
                  description={updatedAt?.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                  isSelected={id === activeChatId}
                  isDisabled={busy}
                  onClick={() => void open(id)}
                  endContent={
                    <IconButton
                      label={`Delete chat ${title}`}
                      icon={<Trash2 aria-hidden="true" className="size-4" />}
                      variant="ghost"
                      className="min-h-11 min-w-11"
                      isDisabled={busy}
                      onClick={() => setDeleteTarget(id)}
                    />
                  }
                />
              ))}
            </List>
          )}
        </VStack>
      </Drawer>
      <AlertDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => { if (!open && !busy) setDeleteTarget(null); }}
        title="Delete this chat?"
        description="The conversation will be permanently removed from your MediTrack account."
        actionLabel="Delete chat"
        onAction={remove}
        isActionLoading={busy}
      />
    </>
  );
}
