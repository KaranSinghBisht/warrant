/**
 * Quick liveness check for the real keys — verifies auth works WITHOUT printing secrets.
 * Run: pnpm tsx --env-file=.env.local scripts/check-keys.ts
 */
import OpenAI from "openai";
import { getEnv } from "../src/lib/env";
import { PravaClient } from "../src/lib/prava/client";
import { redact } from "../src/lib/prava/redact";
import { PravaError } from "../src/lib/prava/types";

async function checkOpenAI() {
  const env = getEnv();
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  try {
    const r = await client.chat.completions.create({
      model: env.OPENAI_MODEL,
      messages: [{ role: "user", content: "reply with the single word: ok" }],
      max_tokens: 5,
    });
    console.log(`✅ OpenAI OK — model ${env.OPENAI_MODEL} replied: "${r.choices[0]?.message?.content?.trim()}"`);
  } catch (e) {
    const msg = (e as Error).message;
    console.log(`❌ OpenAI FAILED (${env.OPENAI_MODEL}): ${msg}`);
  }
}

async function checkPrava() {
  const client = new PravaClient();
  try {
    const health = await client.health();
    console.log(`   Prava health: ${JSON.stringify(health.data)}`);
  } catch (e) {
    console.log(`   Prava health error: ${(e as Error).message}`);
  }
  try {
    const { data, responseId } = await client.listMandates();
    console.log(`✅ Prava secret key OK — GET /v1/mandates authorized (responseId ${responseId}).`);
    console.log(`   mandates payload: ${JSON.stringify(redact(data)).slice(0, 200)}`);
  } catch (e) {
    if (e instanceof PravaError) {
      console.log(`${e.status === 401 ? "❌" : "⚠️"} Prava GET /v1/mandates -> ${e.status} ${e.code ?? ""}: ${e.message}`);
    } else {
      console.log(`❌ Prava error: ${(e as Error).message}`);
    }
  }
}

async function main() {
  await checkOpenAI();
  await checkPrava();
  process.exit(0);
}
main();
