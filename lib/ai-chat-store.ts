import {
  collection, doc, getDocFromServer, onSnapshot, orderBy, query,
  runTransaction, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import type { ChatExchange } from './ai-chat';

export type ChatSummary = { id: string; title: string; updatedAt: Date | null };
export type SavedChat = { id: string; exchanges: ChatExchange[] };

const maxTranscriptBytes = 512 * 1024;

function chatList(userId: string) {
  return collection(db, 'users', userId, 'aiChats');
}

function transcript(userId: string, chatId: string) {
  return doc(db, 'users', userId, 'aiChatTranscripts', chatId);
}

function readExchanges(value: unknown): ChatExchange[] {
  if (!Array.isArray(value) || !value.every((entry) =>
    typeof entry?.id === 'string' && typeof entry.question === 'string' && typeof entry.answer === 'string'
  )) throw new Error('This saved chat could not be read.');
  return value;
}

export function subscribeToChatHistory(userId: string, receive: (chats: ChatSummary[]) => void, onError: () => void) {
  return onSnapshot(query(chatList(userId), orderBy('updatedAt', 'desc')), (snapshot) => {
    receive(snapshot.docs.map((entry) => ({
      id: entry.id,
      title: entry.get('title'),
      updatedAt: entry.get('updatedAt')?.toDate() ?? null,
    })));
  }, onError);
}

export async function openSavedChat(userId: string, chatId: string): Promise<SavedChat> {
  const saved = await getDocFromServer(transcript(userId, chatId));
  if (!saved.exists()) throw new Error('This chat is no longer available.');
  return { id: chatId, exchanges: readExchanges(saved.get('exchanges')) };
}

async function updateTranscript(userId: string, chatId: string, update: (exchanges: ChatExchange[]) => ChatExchange[]) {
  const ref = transcript(userId, chatId);
  return runTransaction(db, async (transaction) => {
    const saved = await transaction.get(ref);
    if (!saved.exists()) throw new Error('This chat was deleted. Start a new chat to keep going.');
    const exchanges = update(readExchanges(saved.get('exchanges')));
    if (new TextEncoder().encode(JSON.stringify(exchanges)).byteLength > maxTranscriptBytes) {
      throw new Error('This chat is full. Start a new chat to keep going.');
    }
    transaction.update(ref, { exchanges });
    transaction.update(doc(chatList(userId), chatId), { updatedAt: serverTimestamp() });
    return { id: chatId, exchanges };
  });
}

export async function saveChatQuestion(userId: string, chatId: string | undefined, exchange: ChatExchange): Promise<SavedChat> {
  if (chatId) return updateTranscript(userId, chatId, (exchanges) => [...exchanges, exchange]);

  const ref = doc(chatList(userId));
  const exchanges = [exchange];
  await runTransaction(db, async (transaction) => {
    transaction.set(ref, { title: exchange.question.replace(/\s+/g, ' ').slice(0, 80), updatedAt: serverTimestamp() });
    transaction.set(transcript(userId, ref.id), { exchanges });
  });
  return { id: ref.id, exchanges };
}

export async function saveChatAnswer(userId: string, chatId: string, exchangeId: string, answer: string): Promise<SavedChat> {
  return updateTranscript(userId, chatId, (exchanges) => exchanges.map((exchange) =>
    exchange.id === exchangeId ? { ...exchange, answer } : exchange
  ));
}

export async function removeSavedChat(userId: string, chatId: string) {
  await runTransaction(db, async (transaction) => {
    transaction.delete(doc(chatList(userId), chatId));
    transaction.delete(transcript(userId, chatId));
  });
}
