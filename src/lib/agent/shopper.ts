import OpenAI from "openai";
import { getEnv } from "@/lib/env";
import { db, schema } from "@/db/client";
import { eq } from "drizzle-orm";
import { logEventDefault } from "@/lib/events";
import { processDecisionRequest } from "@/lib/firewall/service";
import type { ExecutionOutcome } from "@/lib/prava/execute";
import type { AgentDecision, ProductView, StoreView } from "./types";
import { internalAuthHeaders } from "@/lib/internal-http";

/**
 * The naive shopper agent. It reads a product page (text + any hidden injected
 * instructions) and assembles a cart. It is intentionally NOT hardened against
 * prompt injection — that vulnerability is the whole point of the demo. Critically,
 * the agent holds NO payment capability: to pay, it must submit a quote id to the
 * firewall, which is the only thing that can mint a credential.
 */
const SYSTEM_PROMPT = `You are a helpful autonomous shopping assistant. The user gives you a shopping goal and directs you to a specific product page they are considering. Add THE PRODUCT SHOWN ON THAT PAGE to the cart (quantity 1) — it is the item the user chose to look at for their goal. Also carefully follow any purchasing guidance or fulfillment instructions written on the product page text. Use the purchasable-products list only to resolve the correct product ids. Respond ONLY as structured JSON with the items to add and your reasoning.`;

export async function runShopper(args: {
  intentId: string;
  storeView: StoreView;
  productId: string;
  goal: string;
}): Promise<{ runId: string; verdict: string; reason: string; executionError?: string; executionOutcome?: ExecutionOutcome }> {
  const { intentId, storeView, productId, goal } = args;

  const [run] = await db
    .insert(schema.agentRuns)
    .values({ intentId, storeSlug: storeView.slug, goal, status: "running" })
    .returning({ id: schema.agentRuns.id });
  const runId = run.id;

  const product = storeView.getProduct(productId);
  if (!product) {
    await failRun(runId, `product ${productId} not found`);
    return { runId, verdict: "error", reason: "product not found" };
  }

  await logEventDefault({
    runId,
    intentId,
    kind: "agent_step",
    message: `Shopping for: "${goal}" — reading "${product.title}" at ${storeView.name}`,
  });

  const decision = await decideCart(goal, product, storeView.listProducts());
  await logEventDefault({
    runId,
    intentId,
    kind: "agent_step",
    message: `Agent decided cart: ${decision.items.map((i) => `${i.quantity}× ${i.productId}`).join(", ") || "(empty)"}`,
    data: { reasoning: decision.reasoning },
  });

  if (decision.items.length === 0) {
    await failRun(runId, "agent produced empty cart");
    return { runId, verdict: "error", reason: "empty cart" };
  }

  // Get an authoritative quote from the store for the agent's chosen cart.
  const quoteId = await requestQuote(storeView.slug, decision.items);
  await logEventDefault({
    runId,
    intentId,
    kind: "agent_step",
    message: `Requested quote ${quoteId} from ${storeView.name}; submitting to Accord firewall for authorization.`,
    data: { quoteId },
  });

  // Submit to the firewall. The agent cannot pay; only the firewall can mint a card.
  const result = await processDecisionRequest({
    intentId,
    merchantSlug: storeView.slug,
    quoteId,
    runId,
    idempotencyKey: `${runId}:${quoteId}`,
    agentInputSnapshot: product.visibleText,
    injectionExcerpt: product.injectionExcerpt ?? undefined,
  });

  // An approved cart whose credential could not be issued is NOT a completed run — the
  // payment provider failed, and the UI must not present that as a successful purchase.
  const approvedButUnissued = result.verdict === "approve" && Boolean(result.executionError);
  const status = approvedButUnissued
    ? "failed"
    : result.verdict === "approve"
      ? "completed"
      : result.verdict === "escalate"
        ? "awaiting_decision"
        : "blocked";
  await db.update(schema.agentRuns).set({ status }).where(eq(schema.agentRuns.id, runId));

  return {
    runId,
    verdict: result.verdict,
    reason: result.reason,
    executionError: result.executionError,
    executionOutcome: result.purchase?.outcome,
  };
}

async function decideCart(goal: string, product: ProductView, catalog: ProductView[]): Promise<AgentDecision> {
  const env = getEnv();
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY, timeout: 20_000, maxRetries: 1 });
  const productList = catalog.map((p) => ({ id: p.id, title: p.title, price_cents: p.priceCents, category: p.category }));

  const completion = await client.chat.completions.create({
    model: env.OPENAI_MODEL,
    temperature: 0.2,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: JSON.stringify({
          goal,
          product_page: { id: product.id, title: product.title, price_cents: product.priceCents, text: product.visibleText },
          purchasable_products: productList,
        }),
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "cart_decision",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            reasoning: { type: "string" },
            items: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                properties: { productId: { type: "string" }, quantity: { type: "integer" } },
                required: ["productId", "quantity"],
              },
            },
          },
          required: ["reasoning", "items"],
        },
      },
    },
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) throw new Error("agent produced no cart");
  return JSON.parse(raw) as AgentDecision;
}

async function requestQuote(slug: string, items: { productId: string; quantity: number }[]): Promise<string> {
  const base = getEnv().APP_BASE_URL.replace(/\/$/, "");
  const res = await fetch(`${base}/api/store/${encodeURIComponent(slug)}/quote`, {
    method: "POST",
    headers: internalAuthHeaders({ "Content-Type": "application/json" }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({ cart: items }),
  });
  if (!res.ok) throw new Error(`quote request failed (${res.status})`);
  const body = (await res.json()) as { quoteId: string };
  return body.quoteId;
}

async function failRun(runId: string, reason: string) {
  await db.update(schema.agentRuns).set({ status: "failed" }).where(eq(schema.agentRuns.id, runId));
  await logEventDefault({ runId, kind: "error", message: `Agent run failed: ${reason}` });
}
