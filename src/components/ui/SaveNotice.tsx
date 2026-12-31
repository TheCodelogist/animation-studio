"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2 } from "lucide-react";
import { notices } from "@/lib/browser/saveNotice";

export function SaveNotice() {
  const [host, setHost] = useState<HTMLElement>();
  const [notice, setNotice] = useState<{ error: string; id: number }>();

  useEffect(() => {
    // Native modals make everything outside them inert, even a higher z-index.
    const region = document.createElement("div");
    region.setAttribute("aria-atomic", "true");
    region.setAttribute("aria-live", "polite");
    const place = () => {
      const parent = Array.from(document.querySelectorAll("dialog:modal")).at(-1) ?? document.body;
      if (region.parentNode !== parent) parent.append(region);
    };
    place();
    setHost(region);
    const observer = new MutationObserver((records) => {
      if (!region.isConnected || records.some((r) => r.type === "attributes")) place();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    let timer: ReturnType<typeof setTimeout>,
      id = 0;
    const show = (event: Event) => {
      const error = (event as CustomEvent<string>).detail;
      region.setAttribute("aria-live", error ? "assertive" : "polite");
      setNotice({ error, id: ++id });
      clearTimeout(timer);
      timer = setTimeout(() => setNotice(undefined), error ? 6000 : 2500);
    };
    notices.addEventListener("save", show);
    return () => {
      notices.removeEventListener("save", show);
      clearTimeout(timer);
      observer.disconnect();
      region.remove();
    };
  }, []);

  return host && notice
    ? createPortal(
        <div
          key={notice.id}
          className="pointer-events-none fixed left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-[500] w-max max-w-[92vw] -translate-x-1/2 rounded-2xl bg-card shadow-lg print:hidden"
        >
          <div
            className={`flex items-center gap-1 rounded-2xl px-3 py-1.5 text-xs font-medium [overflow-wrap:anywhere] ${notice.error ? "bg-destructive/10 text-destructive" : "bg-ready/15 text-ready"}`}
          >
            {notice.error ? (
              notice.error.startsWith("Could not save") ? (
                notice.error
              ) : (
                `Could not save. ${notice.error}`
              )
            ) : (
              <>
                <CheckCircle2 aria-hidden className="h-3.5 w-3.5" />
                Saved
              </>
            )}
          </div>
        </div>,
        host,
      )
    : null;
}
