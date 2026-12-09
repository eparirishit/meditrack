import type { ChatContextMessage } from "@/lib/ai-chat";

type GenerationRequest = {
  prompt: string;
  instructions?: string;
  image?: string;
  output?: { name: string; schema: object };
  history?: ChatContextMessage[];
};

export async function generateText({
  prompt,
  instructions,
  image,
  output,
  history = [],
}: GenerationRequest): Promise<string> {
  const baseUrl = process.env.AI_BASE_URL?.trim();
  const apiKey = process.env.AI_API_KEY?.trim() || (!baseUrl && process.env.OPENAI_API_KEY?.trim());
  if (!apiKey) {
    throw new Error("AI service API key is not configured.");
  }

  const endpoint = `${(baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "")}/chat/completions`;
  if (process.env.NODE_ENV === "production" && new URL(endpoint).protocol !== "https:") {
    throw new Error("The AI provider endpoint must use HTTPS in production.");
  }
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: process.env.AI_MODEL?.trim() || "gpt-4.1-mini",
      store: false,
      max_completion_tokens: 2000,
      messages: [
        ...(instructions ? [{ role: "system", content: instructions }] : []),
        ...history,
        {
          role: "user",
          content: image
            ? [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: image } }]
            : prompt,
        },
      ],
      ...(output && {
        response_format: { type: "json_schema", json_schema: { ...output, strict: true } },
      }),
    }),
  });

  if (!response.ok) {
    throw new Error(`AI provider request failed (HTTP ${response.status}).`);
  }

  const result = (await response.json().catch(() => null)) as {
    choices?: Array<{ finish_reason?: string; message?: { content?: unknown } }>;
  } | null;
  const choice = result?.choices?.[0];
  const content = choice?.message?.content;
  if (choice?.finish_reason !== "stop" || typeof content !== "string") {
    throw new Error("AI provider did not return a complete response.");
  }

  return content;
}
