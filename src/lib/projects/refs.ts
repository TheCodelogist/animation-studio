import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { checkImage, MAX_IMAGE_BYTES, referenceChanges } from "./referenceImages";

export function listRefs(projectDir: string) {
  const d = path.join(projectDir, "refs");
  return fs.existsSync(d)
    ? fs
        .readdirSync(d, { withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.(png|jpe?g|webp)$/i.test(entry.name))
        .map((entry) => entry.name)
    : [];
}

function decodeImage(value: unknown) {
  const match = typeof value === "string" && /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw new Error("Invalid reference image. Choose PNG, JPEG or WebP.");
  const [, format, encoded] = match;
  if (encoded.length > 4 * Math.ceil(MAX_IMAGE_BYTES / 3)) throw new Error("Each image must be 15 MB or smaller.");
  const bytes = Buffer.from(encoded, "base64");
  checkImage({ type: `image/${format}`, size: bytes.length });
  const valid =
    format === "png"
      ? bytes.toString("hex", 0, 8) === "89504e470d0a1a0a"
      : format === "jpeg"
        ? bytes.toString("hex", 0, 3) === "ffd8ff"
        : bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP";
  if (!valid || bytes.toString("base64") !== encoded) throw new Error("Invalid reference image.");
  return { bytes, extension: format === "jpeg" ? "jpg" : format };
}

// POST appends. PUT supplies the complete list of saved filenames to keep, including [].
export function saveRefs(projectDir: string, refs: unknown, retain?: unknown) {
  const existing = listRefs(projectDir);
  const { remove, uploads } = referenceChanges(existing, retain === undefined ? existing : retain, refs);
  const images = uploads.map(decodeImage);
  const d = path.join(projectDir, "refs");
  if (images.length) fs.mkdirSync(d, { recursive: true });
  const added: string[] = [];
  try {
    for (const { bytes, extension } of images) {
      const file = path.join(d, `ref-${randomUUID()}.${extension}`);
      added.push(file);
      fs.writeFileSync(file, bytes);
    }
  } catch (error) {
    for (const file of added) fs.rmSync(file, { force: true });
    throw error;
  }
  for (const file of remove) fs.unlinkSync(path.join(d, file));
}
