import { NextRequest, NextResponse } from "next/server";
import type { CabinetContextItem } from "@/lib/medicine-ai";
import { readChatContext } from "@/lib/ai-chat";
import { getFirebaseUserId } from "../firebase-session";
import { generateText } from "../provider";
import { checkAiQuota } from "../quota-response";
import { readJsonBody } from "../request-body";

export async function POST(req: NextRequest) {
  const userId = await getFirebaseUserId(req.headers.get("authorization"));
  if (!userId) {
    return NextResponse.json({ error: "Sign in to use AI features." }, { status: 401 });
  }

  try {
    const input = await readJsonBody(req, 128 * 1024);
    if ("status" in input) {
      return NextResponse.json({ error: input.error }, { status: input.status });
    }
    const { query, mode = "report", cabinet, history } = input.body;

    if (!query || typeof query !== "string" || !query.trim()) {
      return NextResponse.json(
        { error: "Please provide a medicine name or question." },
        { status: 400 }
      );
    }
    if (query.length > 4000 || (mode !== "report" && mode !== "chat")) {
      return NextResponse.json({ error: "Invalid question length or mode." }, { status: 400 });
    }
    const denied = await checkAiQuota(userId, mode === 'chat' ? 'questions' : 'reports', req);
    if (denied) return denied;

    const cabinetContext =
      mode === "chat" && Array.isArray(cabinet) && cabinet.length > 0
        ? `\n\nUser's current medicine cabinet inventory (for context if relevant):\n${cabinet
            .slice(0, 25)
            .filter((m): m is CabinetContextItem => typeof m?.name === "string")
            .map(
              (m) =>
                `- ${m.name.slice(0, 200)}${typeof m.purpose === "string" && m.purpose ? ` (${m.purpose.slice(0, 500)})` : ""}${typeof m.expiry === "string" && m.expiry ? `, expires ${m.expiry.slice(0, 20)}` : ""}`
            )
            .join("\n")}`
        : "";

    const prompt =
      mode === "report"
        ? `Provide a structured clinical reference summary for the medicine: "${query.trim()}".
Include these concise Markdown sections:
1. **Primary Uses**
2. **Typical Adult Dosage Guidance**
3. **Common Side Effects**
4. **Precautions, Interactions & Storage**
End with a brief one-line reminder to consult a licensed pharmacist or physician before starting or changing medication.`
        : `User question: ${query.trim()}${cabinetContext}`;

    const text = await generateText({
      prompt,
      history: mode === "chat" ? readChatContext(history) : undefined,
      instructions:
        mode === "chat"
          ? `You are a concise, evidence-grounded medication reference assistant inside a personal medicine cabinet tracker.
Start with a direct answer in one or two sentences. Write in Markdown and choose the layout that fits the question.
Use short headings for longer answers, bullets for key points, and numbered lists for steps. Use a small table only when it makes a comparison easier to read. Keep table cells brief for phone screens.
Highlight relevant safety considerations and drug interactions in a blockquote beginning with > **Safety note**. Include a brief reminder to verify medical decisions with a pharmacist or doctor.
Use Markdown links only for reliable references you can identify. Do not use HTML, images, or wrap the reply in a code fence.`
          : "You are a concise, structured medication safety reference. Output clean Markdown without fluff.",
    });

    return NextResponse.json({
      text: text || "No details available.",
    });
  } catch (error) {
    console.error("AI details error:", error);
    return NextResponse.json({ error: "Failed to retrieve medication details." }, { status: 500 });
  }
}
