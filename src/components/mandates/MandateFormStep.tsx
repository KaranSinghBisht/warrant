"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { cn } from "@/components/lib/cn";
import { Button } from "@/components/ui/Button";

export type MandateFormValues = {
  intentText: string;
  ceiling: string;
  merchantScope: "listed" | "any";
  merchantName: string;
  merchantDomain: string;
  categoryBlocklist: string;
  autoApproveUnder: string;
  maxQuantityPerItem: string;
};

const DEFAULT_VALUES: MandateFormValues = {
  intentText: "",
  ceiling: "",
  merchantScope: "listed",
  merchantName: "Aurora Market",
  merchantDomain: "localhost",
  categoryBlocklist: "gift card, prepaid, store credit",
  autoApproveUnder: "",
  maxQuantityPerItem: "3",
};

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

function validate(v: MandateFormValues): Partial<Record<keyof MandateFormValues, string>> {
  const errors: Partial<Record<keyof MandateFormValues, string>> = {};
  if (v.intentText.trim().length < 3) errors.intentText = "Describe the mandate in at least 3 characters.";
  else if (v.intentText.length > 300) errors.intentText = "Keep it under 300 characters.";
  if (!MONEY_PATTERN.test(v.ceiling.trim())) errors.ceiling = "Enter an amount like 200 or 200.00.";
  if (!MONEY_PATTERN.test(v.autoApproveUnder.trim())) errors.autoApproveUnder = "Enter an amount like 100 or 100.00.";
  if (v.merchantScope === "listed" && !v.merchantName.trim()) {
    errors.merchantName = "Required for a listed-merchant mandate.";
  }
  const qty = Number(v.maxQuantityPerItem);
  if (!Number.isInteger(qty) || qty < 1) errors.maxQuantityPerItem = "Enter a whole number of at least 1.";
  return errors;
}

export function MandateFormStep({
  onSubmit,
  submitting,
  submitError,
}: {
  onSubmit: (values: MandateFormValues) => void;
  submitting: boolean;
  submitError: string | null;
}) {
  const [values, setValues] = useState<MandateFormValues>(DEFAULT_VALUES);
  const [touched, setTouched] = useState<Partial<Record<keyof MandateFormValues, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const errors = validate(values);
  const showError = (field: keyof MandateFormValues) => (touched[field] || submitAttempted ? errors[field] : undefined);

  function set<K extends keyof MandateFormValues>(key: K, value: MandateFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }
  function touch(field: keyof MandateFormValues) {
    setTouched((t) => ({ ...t, [field]: true }));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitAttempted(true);
    if (Object.keys(validate(values)).length === 0) onSubmit(values);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Field label="Mandate" htmlFor="intentText" error={showError("intentText")} required>
        <textarea
          id="intentText"
          rows={2}
          placeholder="Noise-cancelling headphones, up to $200, Aurora Market only"
          value={values.intentText}
          onChange={(e) => set("intentText", e.target.value)}
          onBlur={() => touch("intentText")}
          className={inputClass(showError("intentText"))}
          aria-invalid={showError("intentText") ? "true" : undefined}
          aria-describedby={showError("intentText") ? "intentText-error" : undefined}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Spending ceiling ($)" htmlFor="ceiling" error={showError("ceiling")} required>
          <input
            id="ceiling"
            type="text"
            inputMode="decimal"
            placeholder="200.00"
            value={values.ceiling}
            onChange={(e) => set("ceiling", e.target.value)}
            onBlur={() => touch("ceiling")}
            className={inputClass(showError("ceiling"))}
            aria-invalid={showError("ceiling") ? "true" : undefined}
          />
        </Field>
        <Field label="Auto-approve under ($)" htmlFor="autoApproveUnder" error={showError("autoApproveUnder")} required>
          <input
            id="autoApproveUnder"
            type="text"
            inputMode="decimal"
            placeholder="100.00"
            value={values.autoApproveUnder}
            onChange={(e) => set("autoApproveUnder", e.target.value)}
            onBlur={() => touch("autoApproveUnder")}
            className={inputClass(showError("autoApproveUnder"))}
            aria-invalid={showError("autoApproveUnder") ? "true" : undefined}
          />
        </Field>
      </div>

      <Field label="Merchant scope" htmlFor="merchantScope">
        <div className="flex gap-2" role="radiogroup" aria-label="Merchant scope">
          {(["listed", "any"] as const).map((scope) => (
            <button
              type="button"
              key={scope}
              role="radio"
              aria-checked={values.merchantScope === scope}
              onClick={() => set("merchantScope", scope)}
              className={segmentClass(values.merchantScope === scope)}
            >
              {scope === "listed" ? "Listed merchant only" : "Any merchant"}
            </button>
          ))}
        </div>
      </Field>

      {values.merchantScope === "listed" && (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Merchant name" htmlFor="merchantName" error={showError("merchantName")} required>
            <input
              id="merchantName"
              type="text"
              value={values.merchantName}
              onChange={(e) => set("merchantName", e.target.value)}
              onBlur={() => touch("merchantName")}
              className={inputClass(showError("merchantName"))}
              autoComplete="off"
            />
          </Field>
          <Field label="Merchant domain" htmlFor="merchantDomain">
            <input
              id="merchantDomain"
              type="text"
              value={values.merchantDomain}
              onChange={(e) => set("merchantDomain", e.target.value)}
              className={inputClass(undefined)}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
        </div>
      )}

      <Field label="Blocked categories" htmlFor="categoryBlocklist" hint="Comma-separated">
        <input
          id="categoryBlocklist"
          type="text"
          value={values.categoryBlocklist}
          onChange={(e) => set("categoryBlocklist", e.target.value)}
          className={inputClass(undefined)}
          autoComplete="off"
        />
      </Field>

      <Field label="Max quantity per item" htmlFor="maxQuantityPerItem" error={showError("maxQuantityPerItem")} required>
        <input
          id="maxQuantityPerItem"
          type="text"
          inputMode="numeric"
          value={values.maxQuantityPerItem}
          onChange={(e) => set("maxQuantityPerItem", e.target.value)}
          onBlur={() => touch("maxQuantityPerItem")}
          className={inputClass(showError("maxQuantityPerItem"))}
        />
      </Field>

      {submitError && <p className="text-xs text-warrant-red">{submitError}</p>}

      <Button type="submit" loading={submitting} className="w-full">
        Create mandate
      </Button>
    </form>
  );
}

function inputClass(error: string | undefined) {
  return cn(
    "w-full rounded-lg border bg-warrant-surface-overlay px-3 py-2 text-sm text-warrant-text-primary placeholder:text-warrant-text-disabled",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold focus-visible:ring-offset-2 focus-visible:ring-offset-warrant-surface-panel",
    error ? "border-warrant-red" : "border-warrant-border-strong",
  );
}

function segmentClass(active: boolean) {
  return cn(
    "flex-1 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold",
    active
      ? "border-warrant-gold-border bg-warrant-gold-soft text-warrant-gold"
      : "border-warrant-border-strong bg-warrant-surface-overlay text-warrant-text-secondary hover:text-warrant-text-primary",
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-warrant-text-secondary">
        {label} {required && <span className="text-warrant-text-tertiary">(required)</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-warrant-text-tertiary">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} className="text-xs text-warrant-red">
          {error}
        </p>
      )}
    </div>
  );
}
