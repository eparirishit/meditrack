'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { History, MessageSquarePlus, Sparkles } from 'lucide-react';
import {
  ChatLayout,
  ChatMessageList,
  ChatMessage,
  ChatMessageBubble,
  ChatComposer,
} from '@astryxdesign/core/Chat';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Markdown } from '@astryxdesign/core/Markdown';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { buildChatContext } from '@/lib/ai-chat';
import { saveChatAnswer, saveChatQuestion, type SavedChat } from '@/lib/ai-chat-store';
import { getMedicineDetails } from '@/lib/medicine-ai';
import type { Medicine } from '@/lib/medicine-utils';
import AiUsagePanel from './AiUsagePanel';
import AiChatHistory from './AiChatHistory';

interface AiAssistantViewProps {
  medicines: Medicine[];
  userId: string;
  isMobile: boolean;
  headerActionsTarget: HTMLElement | null;
}

const CABINET_PROMPT = 'Review my cabinet for storage tips and key precautions.';
const STARTER_PROMPTS = [
  'What is Paracetamol used for and max daily limit?',
  'Common side effects of Ibuprofen on an empty stomach?',
  CABINET_PROMPT,
  'How should unused or expired antibiotics be disposed of?',
];

// Assistant-generated images must not trigger requests to remote hosts.
const CHAT_MARKDOWN_COMPONENTS = { image: () => null };

export default function AiAssistantView({ medicines, userId, isMobile, headerActionsTarget }: AiAssistantViewProps) {
  const [chat, setChat] = useState<SavedChat | null>(null);
  const [input, setInput] = useState('');
  const [isResponding, setIsResponding] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [unsavedReply, setUnsavedReply] = useState<{ chatId: string; exchangeId: string; answer: string } | null>(null);

  const messages = chat?.exchanges.flatMap(({ id, question, answer }) => [
    { id: `${id}-q`, role: 'user' as const, content: question },
    ...(answer ? [{ id: `${id}-a`, role: 'assistant' as const, content: answer }] : []),
  ]) ?? [];

  function switchChat(next: SavedChat | null) {
    setChat(next);
    setInput('');
    setErrorMessage(null);
    setUnsavedReply(null);
  }

  async function persistReply(reply: NonNullable<typeof unsavedReply>) {
    try {
      setChat(await saveChatAnswer(userId, reply.chatId, reply.exchangeId, reply.answer));
      setUnsavedReply(null);
    } catch {
      setUnsavedReply(reply);
    }
  }

  const sendPrompt = async (promptText: string, includeCabinet = false) => {
    const trimmed = promptText.trim();
    if (!trimmed || isResponding || unsavedReply) return;
    if (trimmed.length > 4000) {
      setErrorMessage('Keep your question to 4,000 characters or fewer.');
      // ChatComposer clears the input immediately after invoking onSubmit.
      queueMicrotask(() => setInput(promptText));
      return;
    }

    setErrorMessage(null);
    setInput('');
    const exchange = { id: crypto.randomUUID(), question: trimmed, answer: '' };
    setIsResponding(true);

    try {
      const saved = await saveChatQuestion(userId, chat?.id, exchange).catch((error: unknown) => {
        setInput(trimmed);
        if (error instanceof Error && error.name === 'FirebaseError') throw new Error('Could not save your question. Try again.');
        throw error;
      });
      setChat(saved);

      const reply = await getMedicineDetails(trimmed, userId, {
        mode: 'chat',
        history: buildChatContext(saved.exchanges.slice(0, -1)),
        cabinet: includeCabinet ? medicines.slice(0, 25).map((m) => ({
          name: m.name,
          purpose: m.purpose,
          expiry: m.expiry,
        })) : undefined,
      });
      setChat({ ...saved, exchanges: [...saved.exchanges.slice(0, -1), { ...exchange, answer: reply }] });
      await persistReply({ chatId: saved.id, exchangeId: exchange.id, answer: reply });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to reach the assistant right now. Please try again.'
      );
    } finally {
      setIsResponding(false);
    }
  };

  return (
    <VStack width="100%" height="100%" gap={2}>
      <AiUsagePanel key={userId} userId={userId} />
      {headerActionsTarget && createPortal(
        <>
          <Button
            label="History"
            variant="secondary"
            size={isMobile ? 'lg' : 'sm'}
            isIconOnly={isMobile}
            tooltip={isMobile ? 'Chat history' : undefined}
            aria-haspopup="dialog"
            className="max-md:size-11"
            icon={<History aria-hidden="true" className="size-4 max-md:size-5" />}
            isDisabled={isResponding}
            onClick={() => setIsHistoryOpen(true)}
          />
          <Button
            label="New Chat"
            variant="primary"
            size={isMobile ? 'lg' : 'sm'}
            isIconOnly={isMobile}
            tooltip={isMobile ? 'New Chat' : undefined}
            className="max-md:size-11"
            icon={<MessageSquarePlus aria-hidden="true" className="size-4 max-md:size-5" />}
            isDisabled={isResponding}
            onClick={() => switchChat(null)}
          />
        </>,
        headerActionsTarget,
      )}
      {isHistoryOpen && (
        <AiChatHistory
          userId={userId}
          activeChatId={chat?.id}
          onClose={() => setIsHistoryOpen(false)}
          onOpenChat={(next) => {
            switchChat(next);
            setIsHistoryOpen(false);
          }}
          onDeleteChat={(id) => {
            if (id === chat?.id) switchChat(null);
          }}
        />
      )}
      {unsavedReply && (
        <Banner status="error" title="The reply hasn’t been saved to history." description={
          <Button label="Retry saving" size="sm" variant="secondary" isLoading={isResponding} onClick={async () => {
            setIsResponding(true);
            try {
              await persistReply(unsavedReply);
            } finally {
              setIsResponding(false);
            }
          }} />
        } />
      )}
      {errorMessage && (
        <VStack paddingBlockEnd={3}>
          <Banner
            status="error"
            title={errorMessage}
            isDismissable
            onDismiss={() => setErrorMessage(null)}
          />
        </VStack>
      )}

      <ChatLayout
        density="compact"
        composer={
          <ChatComposer
            value={input}
            onChange={setInput}
            onSubmit={(prompt) => void sendPrompt(prompt)}
            placeholder="Ask about uses, dosage, interactions, or storage..."
            isDisabled={isResponding || Boolean(unsavedReply)}
          />
        }
      >
        {messages.length === 0 && isResponding ? (
          <Text role="status" color="secondary" className="p-3">Saving your question…</Text>
        ) : messages.length === 0 ? (
          <VStack
            gap={4}
            align="center"
            width="100%"
            maxWidth={600}
            className="mx-auto"
            paddingBlock={3}
            paddingInline={1}
          >
            <EmptyState
              isCompact
              title="Medication Reference Assistant"
              description="Ask about side effects, timing, storage, or precautions. Chats are saved to your account."
              icon={<Sparkles className="w-6 h-6 text-accent" />}
            />
            <HStack gap={2} wrap="wrap" justify="center" width="100%">
              {STARTER_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendPrompt(q, q === CABINET_PROMPT)}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 min-h-[40px] max-w-full text-left text-primary shadow-sm transition-colors duration-150 hover:bg-tint-hover hover:border-border-strong active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bg"
                >
                  <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" />
                  <Text size="sm" weight="medium" textWrap="pretty">
                    {q === CABINET_PROMPT ? 'Review my cabinet and share up to 25 entries with AI' : q}
                  </Text>
                </button>
              ))}
            </HStack>
          </VStack>
        ) : (
          <ChatMessageList isStreaming={isResponding} align="top">
            {messages.map((turn) => (
              <ChatMessage
                key={turn.id}
                sender={turn.role}
                name={turn.role === 'user' ? 'You' : 'MediTrack Reference'}
              >
                <ChatMessageBubble
                  variant={turn.role === 'assistant' ? 'ghost' : 'filled'}
                  width={turn.role === 'assistant' ? '100%' : undefined}
                >
                  {turn.role === 'assistant' ? (
                    <Markdown density="compact" headingLevelStart={3} components={CHAT_MARKDOWN_COMPONENTS} className="min-w-0 wrap-anywhere">
                      {turn.content}
                    </Markdown>
                  ) : (
                    turn.content
                  )}
                </ChatMessageBubble>
              </ChatMessage>
            ))}

            {isResponding && (
              <ChatMessage sender="assistant" name="MediTrack Reference">
                <ChatMessageBubble variant="ghost" width="100%">
                  <Text role="status" className="sr-only">Checking medication reference</Text>
                  <VStack gap={2} aria-busy="true" className="w-44 max-w-full sm:w-56">
                    <Skeleton height="var(--spacing-3)" />
                    <Skeleton width="75%" height="var(--spacing-3)" index={1} />
                    <Skeleton width="50%" height="var(--spacing-3)" index={2} />
                  </VStack>
                </ChatMessageBubble>
              </ChatMessage>
            )}
          </ChatMessageList>
        )}
      </ChatLayout>
    </VStack>
  );
}
