import { Handlers } from "$fresh/server.ts";
import {
  createSquareCheckout,
  isSquareCheckoutConfigured,
} from "../../utils/payments/squareClient.ts";
import { saveCheckout } from "../../utils/payments/premiumStore.ts";

// Exact-match allowlist — prevents the Origin header from being used to
// redirect post-payment traffic to an attacker-controlled destination
const ALLOWED_REDIRECT_ORIGINS = [
  "https://buttonspa.app",
  "https://www.buttonspa.app",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
];

const CHECKOUT_LIMIT = 10;
const CHECKOUT_WINDOW_MS = 10 * 60 * 1000;
const checkoutBuckets = new Map<string, { count: number; resetAt: number }>();

function checkCheckoutRate(ip: string): boolean {
  const now = Date.now();
  if (checkoutBuckets.size > 1000) {
    for (const [k, v] of checkoutBuckets) {
      if (now > v.resetAt) checkoutBuckets.delete(k);
    }
  }
  const cur = checkoutBuckets.get(ip);
  if (!cur || now > cur.resetAt) {
    checkoutBuckets.set(ip, { count: 1, resetAt: now + CHECKOUT_WINDOW_MS });
    return true;
  }
  cur.count++;
  return cur.count <= CHECKOUT_LIMIT;
}

export const handler: Handlers = {
  async POST(req, ctx) {
    const requestOrigin = (req.headers.get("origin") || "").trim();
    if (!ALLOWED_REDIRECT_ORIGINS.includes(requestOrigin)) {
      return new Response(
        JSON.stringify({ error: "Forbidden origin" }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }
    const remoteHost = ctx.remoteAddr?.hostname;
    const isLoopback = !remoteHost || remoteHost === "127.0.0.1" ||
      remoteHost === "::1";
    const ip = (isLoopback &&
      (req.headers.get("cf-connecting-ip")?.trim() ||
        req.headers.get("x-real-ip")?.trim())) || remoteHost || "unknown";
    if (!checkCheckoutRate(ip)) {
      return new Response(
        JSON.stringify({
          error: "Too many checkout requests. Please wait a few minutes.",
        }),
        {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "600" },
        },
      );
    }

    if (!isSquareCheckoutConfigured()) {
      return new Response(
        JSON.stringify({
          error: "Payments coming soon — Square setup in progress.",
        }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      );
    }

    try {
      const checkoutId = crypto.randomUUID();
      const origin = requestOrigin;
      const redirectUrl = `${origin}/premium/success?checkout_id=${
        encodeURIComponent(checkoutId)
      }`;

      const squareCheckout = await createSquareCheckout({
        checkoutId,
        redirectUrl,
      });

      await saveCheckout({
        id: checkoutId,
        status: "pending",
        providerOrderId: squareCheckout.providerOrderId,
        checkoutUrl: squareCheckout.checkoutUrl,
        createdAt: new Date().toISOString(),
      });

      return new Response(
        JSON.stringify({
          checkoutId,
          checkoutUrl: squareCheckout.checkoutUrl,
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    } catch (error) {
      console.error("[Checkout] Failed:", error);
      return new Response(
        JSON.stringify({ error: "Checkout needs one more try." }),
        { status: 502, headers: { "Content-Type": "application/json" } },
      );
    }
  },
};
