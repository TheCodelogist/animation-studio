export const MAX_REFERENCES = 6;
export const MAX_NOTES = 10000; // length of a look description
export const MAX_IMAGE_BYTES = 15_000_000;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export type ReferenceImage = string | File; // Saved filename or pending upload.

export function checkCount(count: number) {
  if (count > MAX_REFERENCES) throw new Error(`Choose up to ${MAX_REFERENCES} style references in total.`);
}

export function checkImage({ type, size }: Pick<File, "type" | "size">) {
  if (!IMAGE_TYPES.includes(type)) throw new Error("Choose PNG, JPEG or WebP images.");
  if (!size) throw new Error("An image is empty.");
  if (size > MAX_IMAGE_BYTES) throw new Error("Each image must be 15 MB or smaller.");
}

export function addImages(current: ReferenceImage[], files: File[]) {
  checkCount(current.length + files.length);
  files.forEach(checkImage);
  return [...current, ...files];
}

export function referenceChanges(existing: string[], retain: unknown, uploads: unknown) {
  if (!Array.isArray(retain) || !Array.isArray(uploads)) throw new Error("Invalid reference selection.");
  checkCount(retain.length + uploads.length);
  if (new Set(retain).size !== retain.length || retain.some((name) => !existing.includes(name))) {
    throw new Error("The saved references have changed. Reload and try again.");
  }
  // Only remove names from the server's own directory listing.
  return { remove: existing.filter((name) => !retain.includes(name)), uploads: uploads as unknown[] };
}
