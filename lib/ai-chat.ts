export type ChatContextMessage = { role: 'user' | 'assistant'; content: string };
export type ChatExchange = { id: string; question: string; answer: string };

const contextExchanges = 4;
const maxContextMessageLength = 1000;

export function readChatContext(input: unknown): ChatContextMessage[] {
  const history: ChatContextMessage[] = [];
  if (!Array.isArray(input)) return history;

  for (let index = input.length - 1; index >= 0 && history.length < contextExchanges * 2; index--) {
    const message = input[index];
    if ((message?.role !== 'user' && message?.role !== 'assistant') || typeof message.content !== 'string') continue;
    const content = message.content.trim().slice(0, maxContextMessageLength);
    if (content) history.push({ role: message.role, content });
  }

  return history.reverse();
}

export function buildChatContext(exchanges: ChatExchange[]): ChatContextMessage[] {
  return readChatContext(exchanges.filter(({ answer }) => answer).slice(-contextExchanges).flatMap(({ question, answer }) => [
    { role: 'user', content: question }, { role: 'assistant', content: answer },
  ]));
}
