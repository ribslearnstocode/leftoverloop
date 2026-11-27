// Emails a generated "daily food effect" image to the address the user typed.
// Only images produced by the daily-food-effect function (verified by an HMAC
// token, valid 1 hour) can be sent, so this cannot be used to mail arbitrary
// content. Rate limited per IP.
import { corsHeaders, json, MAX_IMAGE_BASE64, originAllowed, rateLimit, verifyImage } from "../_shared/util.ts";

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  if (!originAllowed(req)) return json(req, { error: "Origin not allowed" }, 403);

  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  if (!resendKey || !from) return json(req, { error: "Email sharing is not configured yet." }, 503);

  let body: { email?: unknown; image?: unknown; mimeType?: unknown; token?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "Invalid request body" }, 400);
  }
  const { email, image, mimeType, token } = body;

  if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
    return json(req, { error: "Please enter a valid email address." }, 400);
  }
  if (typeof image !== "string" || image.length > MAX_IMAGE_BASE64 * 2 || typeof token !== "string") {
    return json(req, { error: "Invalid image." }, 400);
  }
  const type = typeof mimeType === "string" && /^image\/(png|jpeg|webp)$/.test(mimeType) ? mimeType : "image/png";

  try {
    if (!(await verifyImage(image, token))) {
      return json(req, { error: "This image has expired. Please generate it again." }, 403);
    }
    if (!(await rateLimit(req, "email", 3))) {
      return json(req, { error: "You can send up to 3 emails per hour." }, 429);
    }
  } catch (e) {
    console.error(e);
    return json(req, { error: "Service temporarily unavailable." }, 503);
  }

  const ext = type.split("/")[1].replace("jpeg", "jpg");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email.trim()],
      subject: "Your LeftoverLoop “daily food effect” photo 🍛",
      html: `<div style="font-family:Arial,sans-serif;color:#1f3d2b;max-width:520px">
        <h2 style="color:#1f5133">What happens if you eat our daily food?</h2>
        <p>Here's your transformed photo — it's attached to this email.</p>
        <p>Jokes aside: good surplus food on campus is free or discounted on
        <strong>LeftoverLoop</strong>. Grab some before it goes to waste!</p>
        <p style="color:#6b7f71;font-size:12px">You received this because someone entered this address on LeftoverLoop's
        "daily food effect" page. We don't store your photo or email address.</p></div>`,
      attachments: [{ filename: `leftoverloop-daily-food-effect.${ext}`, content: image }],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("Resend error", res.status, detail);
    // Resend's sandbox sender can only deliver to the Resend account owner
    // until a sending domain is verified.
    if (res.status === 403 && /testing emails|verify a domain|own email address/i.test(detail)) {
      return json(req, {
        error: "Email sharing is in test mode and can't send to this address yet. Please use Download or Share instead.",
      }, 503);
    }
    if (res.status === 422 && /to`? field|invalid.*(to|email)/i.test(detail)) {
      return json(req, { error: "That email address was rejected. Please check it and try again." }, 400);
    }
    if (res.status === 429) {
      return json(req, { error: "Too many emails are being sent right now. Please try again in a minute." }, 503);
    }
    return json(req, { error: "We couldn't send the email. Please try again later." }, 502);
  }
  return json(req, { ok: true });
});
