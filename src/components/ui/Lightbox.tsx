"use client";
// A big look at a still: the image over the page with its name; click anywhere or Esc to close.
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function Lightbox({
  src,
  title,
  sub,
  onClose,
}: {
  src: string;
  title: string;
  sub?: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onClick={(e) => {
        e.stopPropagation();
        dialog.current?.close();
      }}
      className="m-auto max-h-dvh max-w-full bg-transparent p-0 text-white backdrop:bg-black/80"
    >
      <div className="flex h-dvh w-screen flex-col items-center justify-center gap-3 p-6">
        <button
          type="button"
          className="absolute right-4 top-4 rounded-full bg-white/10 p-2 hover:bg-white/20"
          aria-label="Close"
        >
          <X size={20} />
        </button>
        <img src={src} alt={title} className="min-h-0 max-h-[82vh] max-w-[92vw] rounded-lg object-contain shadow-2xl" />
        <div className="break-words text-center">
          <div className="font-semibold">{title}</div>
          {sub && <div className="text-xs text-white/70">{sub}</div>}
        </div>
      </div>
    </dialog>
  );
}
