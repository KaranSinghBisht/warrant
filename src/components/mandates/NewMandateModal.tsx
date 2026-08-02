"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { postJSON } from "@/components/lib/fetcher";
import type { ArmResult, Intent } from "@/components/lib/types";
import { MandateFormStep, type MandateFormValues } from "@/components/mandates/MandateFormStep";
import { PasskeyCeremonyStep } from "@/components/mandates/PasskeyCeremonyStep";

type Step = "form" | "passkey" | "success";

const STEP_TITLES: Record<Step, string> = {
  form: "New mandate",
  passkey: "Approve with passkey",
  success: "Mandate armed",
};

export function NewMandateModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [step, setStep] = useState<Step>("form");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [intentId, setIntentId] = useState<string | null>(null);
  const [iframeUrl, setIframeUrl] = useState<string | null>(null);

  function reset() {
    setStep("form");
    setSubmitting(false);
    setSubmitError(null);
    setIntentId(null);
    setIframeUrl(null);
  }

  function handleClose() {
    onClose();
    // Let the close transition finish before resetting internal step state.
    setTimeout(reset, 200);
  }

  async function handleSubmit(values: MandateFormValues) {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const isListed = values.merchantScope === "listed";
      const intent = await postJSON<Intent>("/api/intents", {
        intentText: values.intentText.trim(),
        ceiling: values.ceiling.trim(),
        currency: "USD",
        merchantScope: values.merchantScope,
        merchantName: isListed ? values.merchantName.trim() : undefined,
        merchantDomain: isListed ? values.merchantDomain.trim() : undefined,
        categoryBlocklist: values.categoryBlocklist
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        autoApproveUnder: values.autoApproveUnder.trim(),
        maxQuantityPerItem: Number(values.maxQuantityPerItem),
      });
      const arm = await postJSON<ArmResult>(`/api/intents/${intent.id}/arm`);
      setIntentId(intent.id);
      setIframeUrl(arm.iframeUrl);
      setStep("passkey");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Couldn't create the mandate.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleActive() {
    setStep("success");
    onCreated();
  }

  return (
    <Modal open={open} onClose={handleClose} title={STEP_TITLES[step]}>
      {step === "form" && <MandateFormStep onSubmit={handleSubmit} submitting={submitting} submitError={submitError} />}
      {step === "passkey" && intentId && iframeUrl && (
        <PasskeyCeremonyStep intentId={intentId} iframeUrl={iframeUrl} onActive={handleActive} />
      )}
      {step === "success" && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <CheckCircle2 className="h-10 w-10 text-warrant-emerald" aria-hidden="true" />
          <p className="text-sm font-medium text-warrant-text-primary">Mandate is active</p>
          <p className="text-xs text-warrant-text-tertiary">The agent can now shop within its budget envelope.</p>
          <Button onClick={handleClose} className="mt-2">
            Done
          </Button>
        </div>
      )}
    </Modal>
  );
}
