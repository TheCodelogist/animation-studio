import Link from "next/link";

export function NoVideo() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-sm space-y-3 rounded-xl border border-border bg-card p-5 text-sm">
        <p className="font-semibold">This video does not exist</p>
        <p className="text-muted-foreground">It may have been deleted.</p>
        <Link className="btn" href="/animations">
          Back to Animations
        </Link>
      </div>
    </div>
  );
}
