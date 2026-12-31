// Browser only: a reference video becomes a few still frames, so the rest of the app keeps handling images.
export const MAX_VIDEO_SECONDS = 30;
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

/** evenly spaced sample times inside the clip, away from the very first and last frame */
export function frameTimes(duration: number, count: number) {
  if (!(duration > 0) || count < 1) return [];
  return Array.from({ length: count }, (_, i) => +((duration * (i + 1)) / (count + 1)).toFixed(3));
}

export function checkVideo(duration: number) {
  if (!(duration > 0)) throw new Error("This video could not be read.");
  if (duration > MAX_VIDEO_SECONDS + 0.5) throw new Error(`Choose a video of up to ${MAX_VIDEO_SECONDS} seconds.`);
}

export async function videoFrames(file: File, count: number): Promise<File[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.src = url;
  const wait = (event: string) =>
    new Promise<void>((ok, fail) => {
      video.addEventListener(event, () => ok(), { once: true });
      video.addEventListener("error", () => fail(new Error("This video could not be read.")), { once: true });
    });
  try {
    await wait("loadedmetadata");
    checkVideo(video.duration);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const out: File[] = [];
    for (const [i, t] of frameTimes(video.duration, count).entries()) {
      video.currentTime = t;
      await wait("seeked");
      canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.9));
      if (!blob) throw new Error("This video could not be read.");
      out.push(new File([blob], `${file.name.replace(/\.[^.]+$/, "")}-frame-${i + 1}.jpg`, { type: "image/jpeg" }));
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
