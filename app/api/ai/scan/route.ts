import { NextRequest, NextResponse } from "next/server";
import { hasFirebaseSession } from "../firebase-session";
import { generateText } from "../provider";
import { readJsonBody } from "../request-body";

const properties = {
  name: { type: "string" },
  expiry: { type: "string" },
  purpose: { type: "string" },
  quantity: { type: "string" },
  manufacturer: { type: "string" },
};
const fields = Object.keys(properties);

export async function POST(req: NextRequest) {
  if (!(await hasFirebaseSession(req.headers.get("authorization")))) {
    return NextResponse.json({ error: "Sign in to use AI features." }, { status: 401 });
  }

  try {
    const input = await readJsonBody(req, 12 * 1024 * 1024);
    if ("status" in input) {
      return NextResponse.json({ error: input.error }, { status: input.status });
    }
    const { body } = input;
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
    if (!imageBase64) {
      return NextResponse.json({ error: "Missing medicine image payload." }, { status: 400 });
    }
    if (!/^(?:data:image\/(?:jpeg|png|webp|gif);base64,)?[A-Za-z0-9+/]+={0,2}$/i.test(imageBase64)) {
      return NextResponse.json({ error: "Upload a JPEG, PNG, WebP, or GIF image." }, { status: 400 });
    }

    const image = imageBase64.includes(",") ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`;
    const text = await generateText({
      prompt: "Extract medicine details from this packaging photo. Include the brand or generic name and strength if visible, a concise clinical use, the package quantity, and the manufacturer. Use YYYY-MM-DD for the expiry date. If only the month and year are visible, use the last day of that month. Use an empty string for any field you cannot determine.",
      image,
      output: {
        name: "medicine_scan",
        schema: {
          type: "object",
          properties,
          required: fields,
          additionalProperties: false,
        },
      },
    });
    const result = JSON.parse(text);
    if (!result || !fields.every((field) => typeof result[field] === "string")) {
      throw new Error("AI provider returned invalid medicine details.");
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("AI scan error:", error instanceof SyntaxError ? "Invalid AI JSON response." : error);
    return NextResponse.json({ error: "Failed to analyze medicine photo." }, { status: 500 });
  }
}
