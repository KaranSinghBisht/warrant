import { db, schema } from "@/db/client";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { decimalStringToCents } from "@/lib/money";
import { logEventDefault } from "@/lib/events";

/** Input for creating an intent. Amounts arrive as decimal strings from the UI. */
/** A positive 2-decimal money string. Rejects negatives, junk and absurd magnitudes —
 *  a negative ceiling would otherwise create a mandate that can never authorize anything
 *  while still looking valid in the UI. */
const moneyString = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, "must be a positive amount like \"200.00\"")
  .refine((v) => Number(v) > 0, "must be greater than zero")
  .refine((v) => Number(v) <= 1_000_000, "exceeds the maximum supported amount");

export const createIntentSchema = z
  .object({
    intentText: z.string().min(3).max(300),
    ceiling: moneyString,
    currency: z.string().length(3).regex(/^[A-Z]{3}$/, "must be a 3-letter ISO code").default("USD"),
    merchantScope: z.enum(["listed", "any"]).default("listed"),
    merchantName: z.string().max(120).optional(),
    merchantDomain: z.string().max(255).optional(),
    categoryBlocklist: z.array(z.string().max(60)).max(50).default(["gift card", "prepaid", "store credit"]),
    autoApproveUnder: moneyString,
    maxQuantityPerItem: z.number().int().positive().max(1000).default(3),
  })
  .refine((v) => decimalStringToCents(v.autoApproveUnder) <= decimalStringToCents(v.ceiling), {
    message: "autoApproveUnder cannot exceed the ceiling",
    path: ["autoApproveUnder"],
  })
  .refine((v) => v.merchantScope !== "listed" || Boolean(v.merchantName), {
    message: "merchantName is required when merchantScope is \"listed\"",
    path: ["merchantName"],
  });

export type CreateIntentInput = z.infer<typeof createIntentSchema>;

export async function createIntent(input: CreateIntentInput) {
  const [intent] = await db
    .insert(schema.intents)
    .values({
      intentText: input.intentText,
      ceilingCents: decimalStringToCents(input.ceiling),
      currency: input.currency,
      merchantScope: input.merchantScope,
      merchantName: input.merchantName ?? null,
      merchantDomain: input.merchantDomain ?? null,
      categoryBlocklist: input.categoryBlocklist,
      autoApproveUnderCents: decimalStringToCents(input.autoApproveUnder),
      maxQuantityPerItem: input.maxQuantityPerItem,
      status: "arming",
    })
    .returning();
  await logEventDefault({
    intentId: intent.id,
    kind: "arm",
    message: `Mandate drafted: "${intent.intentText}"`,
    data: { ceilingCents: intent.ceilingCents },
  });
  return intent;
}

export function listIntents() {
  return db.query.intents.findMany({ orderBy: [desc(schema.intents.createdAt)] });
}

export function getIntent(id: string) {
  return db.query.intents.findFirst({ where: eq(schema.intents.id, id) });
}
