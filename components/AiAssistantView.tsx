'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Sparkles } from 'lucide-react';
import {
  ChatLayout,
  ChatMessageList,
  ChatMessage,
  ChatMessageBubble,
  ChatComposer,
} from '@astryxdesign/core/Chat';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Banner } from '@astryxdesign/core/Banner';
import { getMedicineDetails } from '@/lib/medicine-ai';
import type { Medicine } from '@/lib/medicine-utils';
import AiUsagePanel from './AiUsagePanel';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AiAssistantViewProps {
  medicines: Medicine[];
  userId: string;
}

const CABINET_PROMPT = 'Review my cabinet for storage tips and key precautions.';
const STARTER_PROMPTS = [
  'What is Paracetamol used for and max daily limit?',
  'Common side effects of Ibuprofen on an empty stomach?',
  CABINET_PROMPT,
  'How should unused or expired antibiotics be disposed of?',
];

export default function AiAssistantView({ medicines, userId }: AiAssistantViewProps) {
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [isResponding, setIsResponding] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sendPrompt = async (promptText: string, includeCabinet = false) => {
    const trimmed = promptText.trim();
    if (!trimmed || isResponding) return;

    setErrorMessage(null);
    setInput('');
    const userTurn: ChatTurn = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    setMessages((prev) => [...prev, userTurn]);
    setIsResponding(true);

    try {
      const reply = await getMedicineDetails(trimmed, userId, {
        mode: 'chat',
        cabinet: includeCabinet ? medicines.slice(0, 25).map((m) => ({
          name: m.name,
          purpose: m.purpose,
          expiry: m.expiry,
        })) : undefined,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: reply,
        },
      ]);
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
            isDisabled={isResponding}
          />
        }
      >
        {messages.length === 0 ? (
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
              description="Ask about side effects, timing, storage, or precautions across the medicines in your cabinet."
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
                <ChatMessageBubble variant="filled">
                  {turn.role === 'assistant' ? (
                    <VStack className="prose prose-sm max-w-none text-primary prose-headings:text-primary prose-strong:text-primary prose-li:text-primary prose-p:text-primary">
                      <ReactMarkdown disallowedElements={['img']}>{turn.content}</ReactMarkdown>
                    </VStack>
                  ) : (
                    turn.content
                  )}
                </ChatMessageBubble>
              </ChatMessage>
            ))}

            {isResponding && (
              <ChatMessage sender="assistant" name="MediTrack Reference">
                <ChatMessageBubble variant="filled">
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
