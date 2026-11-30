// "What will happen if you eat our daily food?"
// Receives a user's photo, asks Gemini to transform it into a chiseled-hero
// portrait and returns the generated image. Photos are processed in
// memory only and are never stored.
import { corsHeaders, IMAGE_TYPES, json, MAX_IMAGE_BASE64, originAllowed, rateLimit, signImage } from "../_shared/util.ts";

export type Gender = "male" | "female";

const MALE_TRAITS = `Create a dramatic black-and-white "chiseled hero" portrait while keeping the person exactly recognizable as the same person. Preserve their face shape, eyes, nose, hairline, distinctive features, and relative skin-tone values in grayscale. Do not turn them into a different person.

- Monochrome, high-contrast, painterly-photoreal digital art look with fine sharpening and visible brush-like texture
- Head turned three-quarters, chin slightly raised, looking off-camera with a confident, warm, wide smile showing teeth and squinting "smiling eyes"
- Strong, sculpted jawline and cheekbones; thick, well-groomed full beard (enhance or add one if they have little facial hair)
- Hair slicked back neatly
- Thick, muscular neck and broad, defined shoulders and upper chest, shown shirtless from the upper chest up
- Hard single key light from the upper left, deep shadows on the right side of the face and neck, strong rim highlights on cheekbones, nose and brow
- Plain dark-gray gradient studio background
- Vertical portrait framing, roughly 3:4`;

const FEMALE_TRAITS = `Create a dramatic black-and-white "chiseled hero" portrait while keeping the person exactly recognizable as the same person. Preserve their face shape, eyes, nose, hairline, distinctive features, and relative skin-tone values in grayscale. Do not turn them into a different person.

- Monochrome, high-contrast, glossy photoreal studio portrait
- Head turned three-quarters and tilted upward, gazing off-camera with a big, joyful, natural smile showing teeth and slightly closed eyes
- Defined cheekbones and jawline, smooth glowing skin with soft sheen, subtle lashes and a small stud earring
- Hair pulled back into a sleek high ponytail flowing over one shoulder
- Toned, athletic neck, collarbones and shoulders, wearing a thin-strap athletic tank top
- Strong key light from the left side, deep falloff into shadow on the far side, bright specular highlights on cheek, nose, lips and collarbones
- Plain medium-gray studio background
- Portrait framing, roughly 9:10, from the upper chest up`;

const COMMON_RULES = `For the requested style, transform the primary person in the uploaded photo. Keep it tasteful and non-explicit. Output only the final image, with no text, watermark, or border.`;

const TRAITS: Record<Gender, string> = {
  male: MALE_TRAITS,
  female: FEMALE_TRAITS,
};

const LABEL: Record<Gender, string> = {
  male: "male chiseled-hero",
  female: "female chiseled-hero",
};

export function buildPrompt(gender: Gender, hasReference: boolean): string {
  const intro = hasReference
    ? `Transform the primary person in the FIRST image (the uploaded photo) into a ${LABEL[gender]} portrait, using the SECOND image only as a style reference for lighting, tone, contrast, and rendering. Do not copy the identity, face, or hair of the person in the reference image.`
    : `Transform the primary person in the uploaded image into a ${LABEL[gender]} portrait.`;

  return `${intro}\n\n${TRAITS[gender]}\n\n${COMMON_RULES}`;
}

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

async function detectGender(image: string, mimeType: string, apiKey: string): Promise<Gender | null> {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [
          { text: "Does the primary person in this image clearly fit the male or female portrait style? If the image contains more than one person, or you cannot confidently tell which style fits, reply with exactly: ask. Otherwise reply with exactly one word: male or female." },
          { inline_data: { mime_type: mimeType, data: image } },
        ] }],
        generationConfig: { responseModalities: ["TEXT"] },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const reply = (data?.candidates?.[0]?.content?.parts ?? [])
      .map((part: GeminiPart) => part.text ?? "")
      .join("")
      .trim()
      .toLowerCase();
    return reply === "male" || reply === "female" ? reply : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  if (!originAllowed(req)) return json(req, { error: "Origin not allowed" }, 403);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return json(req, { error: "This feature is not configured yet." }, 503);

  let body: { image?: unknown; mimeType?: unknown; consent?: unknown; gender?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "Invalid request body" }, 400);
  }

  const { image, mimeType, consent, gender: requestedGender } = body;
  if (requestedGender !== undefined && requestedGender !== "male" && requestedGender !== "female") {
    return json(req, { error: "Choose a male or female portrait style." }, 400);
  }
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
  const gender = (requestedGender as Gender | undefined) ?? await detectGender(image, mimeType, apiKey);
  if (!gender) {
    return json(req, {
      error: "I couldn't confidently choose a style, or the photo may show more than one person. Which style should I use?",
      gender_required: true,
    }, 422);
  }
  const requestParts: unknown[] = reference
    ? [
        { text: buildPrompt(gender, true) },
        { inline_data: { mime_type: mimeType, data: image } },
        { inline_data: { mime_type: reference.mimeType, data: reference.data } },
      ]
    : [{ text: buildPrompt(gender, false) }, { inline_data: { mime_type: mimeType, data: image } }];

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
