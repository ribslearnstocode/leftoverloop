// "What will happen if you eat our daily food?"
// Receives a user's photo, asks Gemini to transform it into a chiseled-hero
// portrait and returns the generated image. Photos are processed in
// memory only and are never stored.
import { corsHeaders, IMAGE_TYPES, json, MAX_IMAGE_BASE64, originAllowed, rateLimit, signImage } from "../_shared/util.ts";

export type Gender = "male" | "female";

const MALE_TRAITS = `Apply a clear, recognizable classic male Gigachad / Chad filter to the uploaded photo itself:

- Keep this exact photo as the base. This is an image edit, not a new portrait. Do not return the original unchanged; make the Chad-style transformation visibly clear.
- Preserve this person's identity and recognizable face: keep the same face shape, eyes, nose, hairline, distinctive features, and natural skin-tone values as grayscale luminance. Do not replace or redesign the face.
- Add the classic Chad look with a more sculpted jaw and cheekbones, a fuller well-groomed beard (enhance existing facial hair or add a natural-looking beard if needed), neatly swept-back hair that retains the person's hairline, and a stronger, athletic neck and shoulders where visible.
- Apply dramatic black-and-white high contrast, crisp detail, realistic skin texture, and directional studio-style highlights and shadows.
- Keep the person's original expression, gaze, head position, pose, camera angle, crop, aspect ratio, clothing, background, and all other people or objects unchanged.`;

const FEMALE_TRAITS = `Apply a clear, recognizable female Chad / Gigachad-style filter to the uploaded photo itself:

- Keep this exact photo as the base. This is an image edit, not a new portrait. Do not return the original unchanged; make the Chad-style transformation visibly clear.
- Preserve this person's identity and recognizable face: keep the same face shape, eyes, nose, hairline, distinctive features, and natural skin-tone values as grayscale luminance. Do not replace or redesign the face.
- Add a confident, athletic female-Chad look with more defined cheekbones and jawline while keeping the face clearly feminine, polished natural lashes, and a healthy skin sheen. Keep the original hair color, hairline, hairstyle, and length; refine the styling only subtly. Do not add facial hair.
- Apply dramatic black-and-white high contrast, crisp glossy detail, and directional studio-style highlights and shadows.
- Keep the person's original expression, gaze, head position, pose, camera angle, crop, aspect ratio, clothing, background, and all other people or objects unchanged.`;

const COMMON_RULES = `Only apply the requested gender-appropriate Chad filter to the primary person in the uploaded photo; preserve the rest of the original photo. Keep the result tasteful and non-explicit. Return only the edited image, with no text, watermark, or border.`;

const TRAITS: Record<Gender, string> = {
  male: MALE_TRAITS,
  female: FEMALE_TRAITS,
};

const LABEL: Record<Gender, string> = {
  male: "male Gigachad / Chad filter",
  female: "female Chad / Gigachad-style filter",
};

export function buildPrompt(gender: Gender, hasReference: boolean): string {
  const intro = hasReference
    ? `Edit the FIRST image (the uploaded photo) itself and apply a ${LABEL[gender]}. Preserve the source photo as the base and keep its composition. The SECOND image is only a style reference for lighting, tone, contrast, and rendering; do not copy that person's identity, face, or hair.`
    : `Edit the uploaded image itself and apply a ${LABEL[gender]}. Preserve the source photo as the base and keep its composition.`;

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
