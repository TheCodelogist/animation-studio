"use client";

import { Info } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId(),
    button = useRef<HTMLButtonElement>(null),
    tip = useRef<HTMLDivElement>(null);

  // A native popover sits above overflow containers and handles Escape and outside taps.
  function position() {
    const panel = tip.current;
    if (!panel?.matches(":popover-open")) return;
    const rect = button.current!.getBoundingClientRect();
    const above = rect.top > innerHeight - rect.bottom;
    const left = rect.left + rect.width / 2 - panel.offsetWidth / 2;
    panel.style.left = Math.max(8, Math.min(left, document.documentElement.clientWidth - panel.offsetWidth - 8)) + "px";
    panel.style.maxHeight = Math.min(480, (above ? rect.top : innerHeight - rect.bottom) - 8) + "px";
    panel.style.top = above ? "auto" : rect.bottom + "px";
    panel.style.bottom = above ? innerHeight - rect.top + "px" : "auto";
  }
  useEffect(() => {
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, []);

  function show() {
    const panel = tip.current!;
    if (panel.matches(":popover-open")) return;
    panel.showPopover();
    panel.scrollTop = 0;
    position();
  }
  const hide = () => tip.current?.hidePopover();

  return (
    <div
      className="inline-flex shrink-0"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") show();
      }}
      onPointerLeave={() => {
        if (document.activeElement !== button.current) hide();
      }}
    >
      <button
        type="button"
        ref={button}
        aria-label={label}
        aria-describedby={id}
        className="inline-flex h-7 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.currentTarget.focus();
          show();
        }}
        onKeyDown={(e) => {
          const panel = tip.current!;
          if (!panel.matches(":popover-open")) return;
          // Keep focus on the trigger while keyboard users read long lists.
          const steps: Record<string, number> = {
            ArrowDown: 40,
            ArrowUp: -40,
            PageDown: panel.clientHeight - 24,
            PageUp: 24 - panel.clientHeight,
            Home: -panel.scrollHeight,
            End: panel.scrollHeight,
          };
          if (e.key in steps) {
            e.preventDefault();
            panel.scrollTop += steps[e.key];
          }
        }}
      >
        <Info aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
      <div
        ref={tip}
        id={id}
        role="tooltip"
        popover="auto"
        onMouseDown={(e) => e.preventDefault()}
        className="fixed inset-auto m-0 w-96 max-w-[calc(100vw-1rem)] space-y-2 overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-3 text-left text-sm leading-5 text-card-foreground shadow-xl"
      >
        {children}
      </div>
    </div>
  );
}
