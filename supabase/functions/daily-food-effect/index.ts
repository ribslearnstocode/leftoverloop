// "What will happen if you eat our daily food?"
// Receives a user's photo, asks Gemini to redraw it as a "chud" meme face and
// returns the generated image. Photos are processed in memory only and are
// never stored.
import { corsHeaders, IMAGE_TYPES, json, MAX_IMAGE_BASE64, originAllowed, rateLimit, signImage } from "../_shared/util.ts";

const PROMPT = `Redraw the person in this photo as a "chud" meme face — the crude,
hand-drawn MS-Paint style Wojak "chud" cartoon: thick wobbly black outlines,
flat pale colours, a big bald or thinning head, scruffy stubble/neckbeard,
small tired beady eyes, a slack open-mouthed expression and a slightly
lumpy face shape. Keep the person recognisable: keep their skin tone, hair
colour, glasses, facial hair, clothing colours and accessories. The joke is
"this is what happens after eating the campus mess food every day", so the
result should be silly and good-natured, never hateful, sexual or demeaning
about any group. Head-and-shoulders portrait, plain light background, no text,
square image.`;

const MODEL = Deno.env.get("GEMINI_IMAGE_MODEL") ?? "gemini-2.5-flash-image";

type GeminiPart = {
  text?: string;
  inlineData?: { mimeType: string; data: string };
  inline_data?: { mime_type: string; data: string };
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  if (!originAllowed(req)) return json(req, { error: "Origin not allowed" }, 403);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return json(req, { error: "This feature is not configured yet." }, 503);

  let body: { image?: unknown; mimeType?: unknown; consent?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "Invalid request body" }, 400);
  }

  const { image, mimeType, consent } = body;
  if (consent !== true) return json(req, { error: "Please confirm you have the right to use this photo." }, 400);
  if (typeof image !== "string" || !/^[A-Za-z0-9+/=]+$/.test(image) || image.length < 1000) {
    return json(req, { error: "Please upload a valid photo." }, 400);
  }
  if (image.length > MAX_IMAGE_BASE64) return json(req, { error: "Photo is too large (max ~3 MB)." }, 413);
  if (typeof mimeType !== "string" || !IMAGE_TYPES.includes(mimeType)) {
    return json(req, { error: "Only JPEG, PNG or WebP photos are supported." }, 400);
  }

  try {
    if (!(await rateLimit(req, "transform", 5))) {
      return json(req, { error: "You've hit the limit of 5 transformations per hour. Try again later!" }, 429);
    }
  } catch (e) {
    console.error(e);
    return json(req, { error: "Service temporarily unavailable." }, 503);
  }

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: image } }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
    }),
  });

  if (!res.ok) {
    console.error("Gemini error", res.status, await res.text().catch(() => ""));
    const msg = res.status === 429 ? "The AI is busy right now — please try again in a minute." : "The AI couldn't process this photo. Please try another one.";
    return json(req, { error: msg }, 502);
  }

  const data = await res.json();
  const parts: GeminiPart[] = data?.candidates?.[0]?.content?.parts ?? [];
  const img = parts.find((p) => p.inlineData?.data || p.inline_data?.data);
  const out = img?.inlineData
    ? { data: img.inlineData.data, mimeType: img.inlineData.mimeType }
    : img?.inline_data
      ? { data: img.inline_data.data, mimeType: img.inline_data.mime_type }
      : null;

  if (!out) {
    const reason = data?.promptFeedback?.blockReason ?? data?.candidates?.[0]?.finishReason;
    console.warn("No image returned", reason);
    return json(req, { error: "The AI declined to transform this photo. Try a clear, front-facing photo of yourself." }, 422);
  }

  return json(req, { image: out.data, mimeType: out.mimeType ?? "image/png", token: await signImage(out.data) });
});
