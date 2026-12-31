"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Maximize2, X } from "lucide-react";
import { addImages, IMAGE_TYPES, MAX_REFERENCES, type ReferenceImage } from "@/lib/projects/referenceImages";
import { Lightbox } from "@/components/ui/Lightbox";
import { MAX_VIDEO_SECONDS, VIDEO_TYPES, videoFrames } from "@/lib/browser/videoFrames";

type Props = { id: string; images: ReferenceImage[]; onApply: (images: ReferenceImage[]) => void };

function Thumbnail({
  id,
  image,
  index,
  compact = false,
}: {
  id: string;
  image: ReferenceImage;
  index: number;
  compact?: boolean;
}) {
  const [url, setUrl] = useState<string>();
  const [large, setLarge] = useState(false);
  useEffect(() => {
    if (typeof image === "string") return;
    const src = URL.createObjectURL(image);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [image]);
  const src = typeof image === "string" ? `/files/p/${id}/refs/${encodeURIComponent(image)}` : url;
  const title = `Reference ${index + 1}`;
  return (
    <>
      <button
        type="button"
        aria-label={`Enlarge reference ${index + 1}`}
        aria-haspopup="dialog"
        onClick={() => setLarge(true)}
        className={`relative overflow-hidden rounded-md bg-recessed ${compact ? "h-10 w-10" : "aspect-video w-full"}`}
      >
        <img src={src} alt={title} className={`h-full w-full ${compact ? "object-cover" : "object-contain"}`} />
        {!compact && (
          <span className="absolute bottom-1 right-1 flex items-center gap-1 rounded bg-black/70 px-2 py-1 text-xs text-white">
            <Maximize2 size={13} />
            View
          </span>
        )}
      </button>
      {large && src && <Lightbox src={src} title={title} onClose={() => setLarge(false)} />}
    </>
  );
}

export function ReferenceImagesDialog({ id, images, onApply, onClose }: Props & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [draft, setDraft] = useState(images);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      // a video adds a few of its frames (up to 4, within the free slots)
      let next = draft;
      for (const file of [...files]) {
        if (!VIDEO_TYPES.includes(file.type)) {
          next = addImages(next, [file]);
          continue;
        }
        const free = MAX_REFERENCES - next.length;
        if (free < 1) throw new Error(`Choose up to ${MAX_REFERENCES} style references in total.`);
        next = addImages(next, await videoFrames(file, Math.min(4, free)));
      }
      setDraft(next);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const close = () => dialog.current?.close();
  const overLimit = draft.length > MAX_REFERENCES;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onPaste={(e) => {
        if (e.clipboardData.files.length) {
          e.preventDefault();
          void add(e.clipboardData.files);
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void add(e.dataTransfer.files);
      }}
      className="fixed left-1/2 top-1/2 bottom-auto right-auto m-0 max-h-[90dvh] w-[94vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/80"
    >
      <div className="space-y-4 p-5">
        <header className="flex items-center gap-3">
          <h2 id={title} className="mr-auto font-semibold">
            Style references
          </h2>
          <span aria-live="polite" className="text-sm tabular-nums">
            {draft.length}/{MAX_REFERENCES}
          </span>
          <button type="button" className="btn" aria-label="Close style references" onClick={close}>
            <X size={16} />
          </button>
        </header>
        <p className="text-sm text-muted-foreground">
          The AI matches the visual style and character design. Your script decides what happens.
        </p>
        <div
          className={`flex flex-col items-center gap-2 rounded-lg border border-dashed p-4 text-sm ${dragging ? "border-primary bg-primary/10" : "border-border"}`}
        >
          Drop images or a short video, or paste here
          <label className="btn cursor-pointer focus-within:ring-2 focus-within:ring-ring">
            <ImagePlus size={16} />
            Choose files
            <input
              type="file"
              multiple
              className="sr-only"
              accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(",")}
              onChange={(e) => {
                void add(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          <span className="text-xs text-muted-foreground">
            PNG · JPEG · WebP up to 15 MB · MP4, WebM or MOV up to {MAX_VIDEO_SECONDS} s (a few frames are used)
          </span>
        </div>
        {(error || overLimit) && (
          <p role="alert" className="text-sm text-destructive">
            {error || "Remove images to keep up to six references."}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {draft.map((image, index) => (
            <div key={index} className="space-y-1">
              <Thumbnail id={id} image={image} index={index} />
              <button
                type="button"
                className="flex items-center gap-1 text-xs text-destructive"
                aria-label={`Remove reference ${index + 1}`}
                onClick={() => {
                  setDraft(draft.filter((_, i) => i !== index));
                  setError("");
                }}
              >
                <X size={14} />
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>
      <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-card p-4">
        <button type="button" className="btn" onClick={close}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={overLimit}
          onClick={() => {
            onApply(draft);
            close();
          }}
        >
          Apply
        </button>
      </footer>
    </dialog>
  );
}

export function StyleReferences({ id, images, onApply }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-medium">Style references</span>
      {images.map((image, index) => (
        <span key={index} className="relative mr-1 inline-flex">
          <Thumbnail id={id} image={image} index={index} compact />
          <button
            type="button"
            title="Remove"
            aria-label={`Remove reference ${index + 1}`}
            onClick={() => onApply(images.filter((_, i) => i !== index))}
            className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-destructive text-white shadow ring-2 ring-card after:absolute after:-inset-1 hover:opacity-90"
          >
            <X size={12} strokeWidth={3} aria-hidden />
          </button>
        </span>
      ))}
      <button type="button" className="btn text-xs" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <ImagePlus size={15} />
        {images.length >= MAX_REFERENCES ? "Manage references" : "Add image/video"}
      </button>
      {open && <ReferenceImagesDialog id={id} images={images} onApply={onApply} onClose={() => setOpen(false)} />}
    </div>
  );
}
