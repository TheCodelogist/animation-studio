export function PanelTabs<T extends string>({
  panel,
  label,
  tabs,
  labels,
  value,
  onChange,
  variant = "segmented",
  defaultTab,
}: {
  panel: string;
  label: string;
  tabs: T[];
  labels: Record<T, string>;
  value: T;
  onChange: (tab: T) => void;
  variant?: "segmented" | "folder";
  defaultTab?: T;
}) {
  const folder = variant === "folder";
  function tabClass(selected: boolean) {
    if (!folder) {
      return `inline-flex h-7 flex-1 items-center justify-center rounded px-2 text-xs font-medium ${selected ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`;
    }
    const base =
      "inline-flex flex-1 flex-wrap items-center justify-center gap-1.5 rounded-t-md border border-muted-foreground/75 px-2 py-2 text-xs focus-visible:z-10 focus-visible:outline-ring";
    return selected
      ? `${base} relative -mb-px border-b-0 border-t-2 border-t-primary bg-background font-semibold text-foreground dark:bg-muted`
      : `${base} mt-1 border-b-0 bg-recessed font-medium text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground`;
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={folder ? "flex shrink-0 gap-1.5 px-2" : "flex shrink-0 gap-1 border-b border-border p-1.5"}
    >
      {tabs.map((key, i) => (
        <button
          key={key}
          type="button"
          role="tab"
          id={`${panel}-${key}`}
          aria-controls={panel}
          aria-selected={value === key}
          tabIndex={value === key ? 0 : -1}
          onClick={() => onChange(key)}
          onKeyDown={(e) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
            if ((e.metaKey || e.ctrlKey || e.altKey) && e.key.startsWith("Arrow")) return;
            e.preventDefault();
            const next =
              e.key === "Home"
                ? 0
                : e.key === "End"
                  ? tabs.length - 1
                  : (i + (e.key === "ArrowLeft" ? tabs.length - 1 : 1)) % tabs.length;
            document.getElementById(`${panel}-${tabs[next]}`)?.focus();
            onChange(tabs[next]);
          }}
          className={tabClass(value === key)}
        >
          {labels[key]}
          {folder && defaultTab === key && (
            <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium leading-tight text-foreground">
              Default
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
