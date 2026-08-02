import { z } from "zod";

/**
 * Central env validation. Server-only — never import from a Client Component.
 * Secrets (Prava key, OpenAI key) live only in this process, never shipped to the browser.
 */
const schema = z.object({
  DATABASE_URL: z.url(),
  PRAVA_SECRET_KEY: z.string().min(1, "PRAVA_SECRET_KEY is required"),
  PRAVA_PUBLISHABLE_KEY: z.string().optional(),
  PRAVA_BASE_URL: z
    .url()
    .refine((value) => new URL(value).protocol === "https:", "PRAVA_BASE_URL must use HTTPS")
    .default("https://sandbox.api.prava.space"),
  OPENAI_API_KEY: z.string().min(1, "OPENAI_API_KEY is required"),
  // Default to the model the evaluation in EVALUATION.md was actually run against, so a
  // fresh clone reproduces the published numbers instead of a configuration we never tested.
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  APP_BASE_URL: z.url().default("http://localhost:3000"),
  // Three principals, three secrets. See lib/access.ts for what each one may reach.
  WARRANT_ACCESS_TOKEN: z.string().min(32, "WARRANT_ACCESS_TOKEN must be at least 32 characters"),
  WARRANT_AGENT_TOKEN: z.string().min(32, "WARRANT_AGENT_TOKEN must be at least 32 characters"),
  WARRANT_INTERNAL_TOKEN: z.string().min(32, "WARRANT_INTERNAL_TOKEN must be at least 32 characters"),
  WARRANT_CARDHOLDER_EMAIL: z.email().default("warrant-demo@example.com"),
});

/** Separation of duties is only real if the three tokens are actually different values. */
function assertDistinctPrincipals(env: Env): void {
  const principals: [string, string][] = [
    ["WARRANT_ACCESS_TOKEN", env.WARRANT_ACCESS_TOKEN],
    ["WARRANT_AGENT_TOKEN", env.WARRANT_AGENT_TOKEN],
    ["WARRANT_INTERNAL_TOKEN", env.WARRANT_INTERNAL_TOKEN],
  ];
  for (let i = 0; i < principals.length; i++) {
    for (let j = i + 1; j < principals.length; j++) {
      if (principals[i][1] === principals[j][1]) {
        throw new Error(
          `Invalid environment configuration:\n  - ${principals[i][0]} and ${principals[j][0]} must be different secrets; ` +
            `sharing one collapses the agent/operator boundary this system exists to enforce.`,
        );
      }
    }
  }
}

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  assertDistinctPrincipals(parsed.data);
  cached = parsed.data;
  return cached;
}
