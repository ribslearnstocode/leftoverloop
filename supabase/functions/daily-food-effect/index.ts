// "What will happen if you eat our daily food?"
// Receives a user's photo, asks Gemini to transform it into the Gigachad /
// Chad meme aesthetic and returns the generated image. Photos are processed in
// memory only and are never stored.
import { corsHeaders, IMAGE_TYPES, json, MAX_IMAGE_BASE64, originAllowed, rateLimit, signImage } from "../_shared/util.ts";

export type Gender = "male" | "female";

const SHARED_STYLE = `- Dramatic black-and-white (monochrome grayscale) portrait photography
- High contrast, deep shadows, glossy realistic skin texture with visible pores
- Dark charcoal-gray studio background with a subtle gradient, no props
- Single strong key light from the upper side, creating sharp highlights on cheekbones, jaw, neck, and shoulders
- Head slightly tilted and turned, chin lifted, looking off-camera with a confident, proud gaze
- Looks like a real photograph, not a cartoon, illustration, or 3D render`;

const MALE_TRAITS = `Preserve the original person's identity, facial features, hair color, and recognizable characteristics, but exaggerate their appearance into the classic Gigachad archetype:

- Extremely masculine, sharply chiseled facial structure
- Strong, prominent jawline and square chin
- High, defined cheekbones and a heavy brow with deep-set eyes
- Thick, muscular neck, visible traps, broad and exaggerated shoulders
- Slicked-back, neatly styled hair
- Full, well-groomed thick beard (or sharp stubble if the person has little facial hair)
- Confident, slightly smug side-smile showing teeth
${SHARED_STYLE}`;

const FEMALE_TRAITS = `Preserve the original person's identity, facial features, hair color, and recognizable characteristics, but exaggerate their appearance into the "Female Chad" (Gigachad-style) archetype:

- Sharply defined, symmetrical facial structure that stays clearly feminine
- Strong, angular jawline and defined chin
- High, sculpted cheekbones and bright, confident eyes with natural lashes
- Long, toned neck with visible tendons, defined collarbones, athletic traps, and strong, broad shoulders
- Hair pulled back into a sleek, slicked-back ponytail
- Wide, genuine, radiant smile showing teeth, confident and self-assured
- Fit, athletic, toned physique
- No beard or masculine facial hair
${SHARED_STYLE}`;

const COMMON_RULES = `Keep the original person's pose, camera angle, composition, and clothing as close to the source image as possible. The result should look like this exact person has been transformed into the legendary Chad meme character.

Do not add text, watermarks, logos, or meme captions.`;

const TRAITS: Record<Gender, string> = {
  male: MALE_TRAITS,
  female: FEMALE_TRAITS,
};

const LABEL: Record<Gender, string> = {
  male: "Gigachad / Chad",
  female: "Female Chad (Gigachad-style)",
};

export function buildPrompt(gender: Gender, hasReference: boolean): string {
  const intro = hasReference
    ? `Transform the person in the FIRST image (the uploaded photo) into the iconic ${LABEL[gender]} meme aesthetic, using the SECOND image as the exact style reference for lighting, tone, contrast, and rendering. Do NOT copy the identity, face, or hair of the person in the reference image. Use only its style.`
    : `Transform the person in the uploaded image into the iconic ${LABEL[gender]} meme aesthetic.`;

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

async function detectGender(image: string, mimeType: string, apiKey: string): Promise<Gender> {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [
          { text: "Does the person in this image appear male or female? Reply with exactly one word: male or female." },
          { inline_data: { mime_type: mimeType, data: image } },
        ] }],
        generationConfig: { responseModalities: ["TEXT"] },
      }),
    });
    if (!res.ok) return "male";
    const data = await res.json();
    const reply = (data?.candidates?.[0]?.content?.parts ?? [])
      .map((part: GeminiPart) => part.text ?? "")
      .join("")
      .trim()
      .toLowerCase();
    return reply === "male" || reply === "female" ? reply : "male";
  } catch {
    return "male";
  }
}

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
  const gender = await detectGender(image, mimeType, apiKey);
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
