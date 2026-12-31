"use client";
// The Reels / Shorts app on top of the preview: what its top bar, side buttons and bottom text cover, and the safe area
// inside (top 14 %, bottom 35 %, left 6 %, right 11 %). Only a guide: nothing of it is rendered into the video.
export function ReelsGuide() {
  const band = "absolute flex items-center justify-center bg-black/45 text-[10px] font-medium text-white/90";
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-md" aria-hidden>
      <div className={`${band} inset-x-0 top-0 h-[14%]`}>Top bar</div>
      <div className={`${band} inset-x-0 bottom-0 h-[35%] flex-col gap-1`}>
        <span>Username · caption · audio</span>
        <span className="opacity-70">(covered on Reels / Shorts)</span>
      </div>
      <div className="absolute right-0 top-[14%] flex h-[51%] w-[11%] flex-col items-center justify-end gap-[6%] bg-black/45 pb-[4%]">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="aspect-square w-[55%] rounded-full border-2 border-white/80" />
        ))}
      </div>
      <div className="absolute left-0 top-[14%] h-[51%] w-[6%] bg-black/30" />
      <div className="absolute left-[6%] right-[11%] top-[14%] bottom-[35%] rounded-sm border-2 border-dashed border-yellow-300/90">
        <span className="absolute left-1 top-1 rounded bg-yellow-300/90 px-1 text-[9px] font-semibold text-black">
          Safe for text
        </span>
      </div>
    </div>
  );
}
