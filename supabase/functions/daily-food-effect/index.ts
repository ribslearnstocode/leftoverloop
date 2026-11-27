// "What will happen if you eat our daily food?"
// Receives a user's photo, asks Gemini to transform it into the Gigachad /
// Chad meme aesthetic and returns the generated image. Photos are processed in
// memory only and are never stored.
import { corsHeaders, IMAGE_TYPES, json, MAX_IMAGE_BASE64, originAllowed, rateLimit, signImage } from "../_shared/util.ts";

const CHAD_TRAITS = `Preserve the original person's identity, facial features, hairstyle, expression, and recognizable characteristics, but exaggerate their appearance into the classic Chad archetype:

- Extremely masculine, sharply defined facial structure
- Strong, prominent jawline and square chin
- Defined cheekbones and deep-set eyes
- Broad, muscular neck and exaggerated shoulders
- Subtle facial hair or thick beard if appropriate
- Slicked-back hair with a clean, masculine appearance
- Confident, slightly smug Chad expression with a subtle smile
- Dramatic black-and-white photography
- High contrast, deep shadows, realistic skin texture
- Dark, minimal studio background
- Cinematic lighting emphasizing facial structure and muscles
- Classic 2020s Gigachad meme aesthetic

Make the transformation look like a realistic photograph rather than a cartoon or illustration.

Keep the original person's pose, camera angle, and composition as close to the source image as possible. The result should look like the person has been transformed into the legendary Chad meme character.

Do not add text, watermarks, or meme captions.`;

const PROMPT_WITH_REFERENCE = `Transform the person in the FIRST image (the uploaded photo) into the iconic Gigachad / Chad meme aesthetic, using the SECOND image as the exact style reference. Do not copy the identity of the person in the reference image — only its style.

${CHAD_TRAITS}`;

const PROMPT_NO_REFERENCE = `Transform the person in the uploaded image into the iconic Gigachad / Chad meme aesthetic.

${CHAD_TRAITS}`;

const MODEL = Deno.env.get("GEMINI_IMAGE_MODEL") ?? "gemini-3.1-flash-image";

// Optional: public URL of a style reference image (JPEG/PNG/WebP, < 4 MB).
const REFERENCE_URL = Deno.env.get("CHAD_REFERENCE_IMAGE_URL") ?? "";
let referenceCache: { data: string; mimeType: string } | null = null;

async function loadReference(): Promise<{ data: string; mimeType: string } | null> {
  if (!REFERENCE_URL) return null;
  if (referenceCache) return referenceCache;
  try {
    const r = await fetch(REFERENCE_URL);
    const mimeType = (r.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!r.ok || !IMAGE_TYPES.includes(mimeType)) throw new Error(`HTTP ${r.status} ${mimeType}`);
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > 4 * 1024 * 1024) throw new Error("reference image too large");
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    referenceCache = { data: btoa(bin), mimeType };
    return referenceCache;
  } catch (e) {
    console.warn("Reference image unavailable, continuing without it:", e);
    return null;
  }
}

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

  const reference = await loadReference();
  const requestParts: unknown[] = reference
    ? [
        { text: PROMPT_WITH_REFERENCE },
        { inline_data: { mime_type: mimeType, data: image } },
        { inline_data: { mime_type: reference.mimeType, data: reference.data } },
      ]
    : [{ text: PROMPT_NO_REFERENCE }, { inline_data: { mime_type: mimeType, data: image } }];

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: requestParts }],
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
