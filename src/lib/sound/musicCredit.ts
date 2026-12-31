import type { MusicCredit } from "./music";

/** the credit a CC BY track asks for wherever the video is shown ("" = no credit needed). It is also in the MP4's comment. */
export const musicCredit = (c?: MusicCredit) =>
  c?.license === "by"
    ? `Music: “${c.title}” by ${c.creator} · ${c.sourcePage} · CC BY ${c.licenseVersion} ${c.licenseUrl} · edited for this video`
    : "";
