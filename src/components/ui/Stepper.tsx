import { Check } from "lucide-react";
import { createFlow, type Door, type Phase } from "@/lib/projects/createFlow";

// one stepper for the whole creation flow, shown above every screen of it
export function Stepper({ door, phase }: { door: Door; phase: Phase }) {
  const { steps, at } = createFlow(door, phase);
  return (
    <ol
      className={`${phase === "edit" ? "min-w-0" : "mb-5"} flex items-center gap-1.5 overflow-x-auto rounded-xl border border-border bg-card px-3 py-2.5`}
      aria-label="Progress"
    >
      {steps.map((t, i) => (
        <li key={t} className="flex shrink-0 items-center gap-1.5" aria-current={i === at ? "step" : undefined}>
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${i < at ? "bg-ready text-white" : i === at ? "bg-primary text-primary-foreground ring-4 ring-primary/15" : "bg-muted text-muted-foreground"}`}
          >
            {i < at ? <Check className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <span
            className={`text-xs ${i !== at ? "sr-only sm:not-sr-only" : ""} ${i === at ? "font-semibold text-foreground" : i < at ? "text-foreground/80" : "text-muted-foreground"}`}
          >
            {t}
          </span>
          {i < steps.length - 1 && (
            <span className={`mx-1 hidden h-px sm:block sm:w-10 ${i < at ? "bg-ready" : "bg-border"}`} />
          )}
        </li>
      ))}
    </ol>
  );
}
