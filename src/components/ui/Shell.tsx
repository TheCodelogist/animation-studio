"use client";
// The app frame: sidebar (Create / Manage) and a page header with the theme button.
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Clapperboard, FolderOpen, Menu, Palette, Settings, Trash2, Wand2, X } from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const NAV = [
  {
    section: "Create",
    items: [
      { href: "/create", label: "Create Animation", icon: Wand2 },
      { href: "/animations", label: "Animations", icon: FolderOpen },
      { href: "/samples", label: "Samples", icon: Clapperboard },
    ],
  },
  {
    section: "Manage",
    items: [
      { href: "/styles", label: "Styles", icon: Palette },
      { href: "/cleanup", label: "File cleanup", icon: Trash2 },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const path = usePathname();
  const collapsible = path === "/create" || path === "/settings";
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className={`flex print:block print:h-auto ${collapsible ? "relative h-dvh" : "h-screen"}`}>
      {collapsible && (
        <button
          type="button"
          aria-label="Navigation"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          className="absolute left-3 top-3 rounded-md p-1.5 hover:bg-accent md:hidden print:hidden"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      )}
      <aside
        id="sidebar"
        className={`print:hidden flex w-56 shrink-0 flex-col border-r border-border bg-card dark:bg-recessed ${collapsible ? "max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:top-14 max-md:w-full max-md:overflow-y-auto" : ""} ${collapsible && !menuOpen ? "max-md:hidden" : ""}`}
      >
        <div className="flex items-center gap-2 px-4 py-3">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <span className="text-sm font-semibold">Animation Studio</span>
        </div>
        <nav className="flex-1 space-y-4 px-2 py-2">
          {NAV.map((g) => (
            <div key={g.section}>
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {g.section}
              </div>
              {g.items.map(({ href, label, icon: Icon }) => {
                const on = path === href || (href === "/animations" && path.startsWith("/p/"));
                return (
                  <a
                    key={href}
                    href={href}
                    className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm ${on ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden print:block print:overflow-visible">
        <header
          className={`print:hidden flex shrink-0 items-center justify-between border-b border-border px-6 py-2.5 ${collapsible ? "max-md:h-14 max-md:pl-14 max-md:pr-3" : ""}`}
        >
          <div>
            <div className="text-sm font-semibold">{title}</div>
            {subtitle && (
              <div className={`text-xs text-muted-foreground ${collapsible ? "max-md:hidden" : ""}`}>{subtitle}</div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
          </div>
        </header>
        {/* relative: a hidden (sr-only) text would otherwise make the whole page longer */}
        <main
          className={`relative flex-1 overflow-auto print:overflow-visible ${collapsible ? "scroll-pb-28" : ""} ${collapsible && menuOpen ? "max-md:invisible" : ""}`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
