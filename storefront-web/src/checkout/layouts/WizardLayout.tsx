import { useMemo, useState } from "react";
import { Check, ChevronLeft } from "lucide-react";
import { ContactStep } from "../components/ContactStep";
import { AddressBook } from "../components/AddressBook";
import { AddressForm } from "../components/AddressForm";
import { ShippingMethods } from "../components/ShippingMethods";
import { PaymentSection } from "../components/PaymentSection";
import { OrderSummary } from "../components/OrderSummary";
import { CheckoutActions, CheckoutState } from "../hooks/useCheckoutDemo";
import { useCheckoutConfig, formatMoney } from "../config";
import { PlaceOrderBar } from "./TwoColumnLayout";
import { checkoutDocumentKind } from "../checkoutDocumentCopy";

export function WizardLayout({ state, actions }: { state: CheckoutState; actions: CheckoutActions }) {
  const { showSavedAddresses, showShippingMethods, locale } = useCheckoutConfig();
  const requiresShipping = state.requiresShipping !== false;
  const showShippingStep = requiresShipping && showShippingMethods && state.shippingMethods.length > 0;

  const steps = useMemo(() => {
    const list: string[] = ["Information"];
    if (showShippingStep) list.push("Shipping");
    list.push("Payment", "Review");
    return list;
  }, [showShippingStep]);

  const [step, setStep] = useState("Information");
  const [addingNew, setAddingNew] = useState(false);
  const idx = Math.max(0, steps.indexOf(step));
  const hasSaved = showSavedAddresses && (state.customer.savedAddresses?.length ?? 0) > 0;
  const selectedShippingLabel = state.shippingMethods.find((m) => m.id === state.shippingMethodId)?.label;
  const documentKind = checkoutDocumentKind(state.checkoutIntentKind);

  // If shipping step was removed while on it, jump to Payment
  const activeStep = steps.includes(step) ? step : "Payment";

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-3 py-6 sm:px-4 md:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(340px,460px)] lg:items-start lg:gap-8">
      <div className="min-w-0 space-y-4">
        <ProgressIndicator steps={steps} current={steps.indexOf(activeStep)} />

        <div className="ck-surface ck-border ck-radius-md p-4 md:p-6">
          {activeStep === "Information" && (
            <div className="space-y-5">
              <Header title="Contact information" onBack={null} />
              <ContactStep
                customer={state.customer}
                onChange={actions.setCustomer}
                fieldErrors={state.fieldErrors}
              />
              {requiresShipping && (
                <>
                  <h3 className="text-sm font-semibold">Shipping address</h3>
                  {hasSaved && !addingNew ? (
                    <AddressBook
                      addresses={state.customer.savedAddresses!}
                      selectedId={state.selectedSavedAddressId}
                      onSelect={actions.selectSavedAddress}
                      onAddNew={() => setAddingNew(true)}
                    />
                  ) : (
                    <AddressForm
                      initial={state.shippingAddress}
                      onSubmit={actions.setShippingAddress}
                      onChange={actions.setShippingAddress}
                      hideSubmit
                      hidePhone
                      fieldErrors={state.fieldErrors}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {activeStep === "Shipping" && showShippingStep && (
            <div className="space-y-5">
              <Header title="Shipping method" onBack={() => setStep("Information")} />
              <ShippingMethods
                methods={state.shippingMethods}
                selectedId={state.shippingMethodId}
                onSelect={actions.setShippingMethod}
              />
            </div>
          )}

          {activeStep === "Payment" && (
            <div className="space-y-5">
              <Header
                title="Payment"
                onBack={() => setStep(showShippingStep ? "Shipping" : "Information")}
              />
              <PaymentSection onChange={actions.setPayment} value={state.payment} total={state.cart.total} documentKind={documentKind} />
            </div>
          )}

          {activeStep === "Review" && (
            <div className="space-y-5">
              <Header title={documentKind === "booking" ? "Review your booking" : documentKind === "subscription" ? "Review your subscription" : "Review your order"} onBack={() => setStep("Payment")} />
              <ReviewBlock label="Contact" value={state.customer.email ?? "—"} onEdit={() => setStep("Information")} />
              {requiresShipping && (
                <ReviewBlock
                  label="Ship to"
                  value={
                    state.shippingAddress
                      ? `${state.shippingAddress.fullName} · ${state.shippingAddress.line1}, ${state.shippingAddress.city}`
                      : "—"
                  }
                  onEdit={() => setStep("Information")}
                />
              )}
              {showShippingStep && (
                <ReviewBlock
                  label="Method"
                  value={state.shippingMethods.find((m) => m.id === state.shippingMethodId)?.label ?? "—"}
                  onEdit={() => setStep("Shipping")}
                />
              )}
              <ReviewBlock
                label="Payment"
                value={
                  state.payment?.kind === "tab"
                    ? `Card · ${state.payment.tab}`
                    : state.payment?.kind === "provider"
                      ? state.payment.provider
                      : "—"
                }
                onEdit={() => setStep("Payment")}
              />
            </div>
          )}
        </div>

        {activeStep !== "Review" ? (
          <button
            type="button"
            className="ck-btn-primary"
            onClick={() => setStep(steps[Math.min(steps.length - 1, idx + 1)])}
          >
            Continue to {steps[idx + 1]} · {formatMoney(state.cart.total, locale)}
          </button>
        ) : (
          <PlaceOrderBar state={state} actions={actions} />
        )}
      </div>

      <div className="min-w-0 lg:self-start lg:pl-1 lg:sticky lg:top-6">
        <OrderSummary
          cart={state.cart}
          selectedShippingLabel={requiresShipping ? selectedShippingLabel : undefined}
          showShipping={requiresShipping}
          documentKind={documentKind}
          collapsibleOnMobile
          onApplyCoupon={actions.applyCoupon}
          onRemoveCoupon={actions.removeCoupon}
        />
      </div>
    </div>
  );
}

function ProgressIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="ck-surface ck-border ck-radius-md flex items-center gap-2 p-3 text-sm">
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span
              className="flex h-6 w-6 items-center justify-center text-xs font-medium"
              style={{
                borderRadius: "999px",
                background: done ? "hsl(var(--success))" : active ? "hsl(var(--brand-primary))" : "hsl(var(--surface-muted))",
                color: done || active ? "hsl(var(--brand-primary-foreground))" : "hsl(var(--text-muted))",
              }}
            >
              {done ? <Check size={12} /> : i + 1}
            </span>
            <span
              className="hidden sm:inline"
              style={{
                color: active ? "hsl(var(--text))" : "hsl(var(--text-muted))",
                fontWeight: active ? 600 : 400,
              }}
            >
              {s}
            </span>
            {i < steps.length - 1 && <span className="ck-border-t flex-1" />}
          </li>
        );
      })}
    </ol>
  );
}

function Header({ title, onBack }: { title: string; onBack: (() => void) | null }) {
  return (
    <div className="flex items-center gap-2">
      {onBack && (
        <button type="button" className="ck-btn-ghost flex items-center gap-1" onClick={onBack}>
          <ChevronLeft size={14} /> Back
        </button>
      )}
      <h2 className="text-base font-semibold">{title}</h2>
    </div>
  );
}

function ReviewBlock({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="ck-border ck-radius-md flex items-start justify-between gap-3 p-3">
      <div>
        <div className="ck-text-muted text-xs uppercase tracking-wide">{label}</div>
        <div className="text-sm">{value}</div>
      </div>
      <button type="button" className="ck-btn-ghost" onClick={onEdit}>
        Edit
      </button>
    </div>
  );
}
