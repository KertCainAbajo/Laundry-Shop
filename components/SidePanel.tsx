import type { ReactNode } from "react";

/** Desktop (≥768 px): ~400 px panel on the left, like Google Maps on a computer. */
export function SidePanel({ header, children }: { header?: ReactNode; children: ReactNode }) {
  return (
    <aside
      aria-label="Laundry shops"
      className="relative z-10 flex h-full w-[400px] shrink-0 flex-col border-r bg-background shadow-[2px_0_8px_rgba(0,0,0,0.06)]"
    >
      {header && <div className="space-y-3 border-b p-3">{header}</div>}
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  );
}
