// The page around one step of making a video.

export function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-primary/20 p-px shadow-xl shadow-primary/10">
      <section className="overflow-clip rounded-[15px] bg-card">{children}</section>
    </div>
  );
}
