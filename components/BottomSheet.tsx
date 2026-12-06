"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SheetSnap = "peek" | "half" | "full";

const PEEK_PX = 104;
const FULL_VH = 0.9;
const ORDER: SheetSnap[] = ["peek", "half", "full"];

function visiblePx(snap: SheetSnap, vh: number) {
  return snap === "peek" ? PEEK_PX : snap === "half" ? vh * 0.5 : vh * FULL_VH;
}

/**
 * Phone: draggable bottom sheet with three snap points. The handle is also a button
 * (tap / Enter cycles peek → half → full) so it works without dragging.
 */
export function BottomSheet({
  snap,
  onSnapChange,
  title,
  children,
}: {
  snap: SheetSnap;
  onSnapChange: (s: SheetSnap) => void;
  title: ReactNode;
  children: ReactNode;
}) {
  const [dragPx, setDragPx] = useState<number | null>(null);
  const start = useRef<{ y: number; visible: number; moved: boolean } | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    start.current = { y: e.clientY, visible: visiblePx(snap, window.innerHeight), moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    const dy = s.y - e.clientY;
    if (Math.abs(dy) > 4) s.moved = true;
    if (s.moved) setDragPx(Math.max(PEEK_PX * 0.6, Math.min(window.innerHeight * FULL_VH, s.visible + dy)));
  };
  const onPointerUp = () => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (!s.moved) {
      onSnapChange(ORDER[(ORDER.indexOf(snap) + 1) % ORDER.length]);
      setDragPx(null);
      return;
    }
    const vh = window.innerHeight;
    const v = dragPx ?? s.visible;
    const nearest = ORDER.reduce((best, k) => (Math.abs(visiblePx(k, vh) - v) < Math.abs(visiblePx(best, vh) - v) ? k : best));
    onSnapChange(nearest);
    setDragPx(null);
  };

  const visible = dragPx != null ? `${dragPx}px` : snap === "peek" ? `${PEEK_PX}px` : snap === "half" ? "50dvh" : `${FULL_VH * 100}dvh`;

  return (
    <section
      aria-label="Shop list"
      className={cn(
        "fixed inset-x-0 bottom-0 z-20 flex flex-col rounded-t-2xl bg-background shadow-[0_-4px_16px_rgba(0,0,0,0.12)]",
        dragPx == null && "transition-[height] duration-200 ease-out",
      )}
      style={{ height: visible, paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <button
        type="button"
        aria-label={snap === "full" ? "Collapse list" : "Expand list"}
        aria-expanded={snap !== "peek"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") onSnapChange(ORDER[Math.min(2, ORDER.indexOf(snap) + 1)]);
          if (e.key === "ArrowDown") onSnapChange(ORDER[Math.max(0, ORDER.indexOf(snap) - 1)]);
        }}
        onClick={(e) => {
          // Keyboard activation (pointer taps are handled in onPointerUp).
          if (e.detail === 0) onSnapChange(ORDER[(ORDER.indexOf(snap) + 1) % ORDER.length]);
        }}
        className="flex w-full shrink-0 cursor-grab touch-none flex-col items-center gap-2 pt-2 pb-1 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
      >
        <span className="h-1.5 w-10 rounded-full bg-gray-300" aria-hidden />
        <span className="text-sm font-semibold">{title}</span>
      </button>
      <div className={cn("min-h-0 flex-1 overscroll-contain", snap === "peek" && dragPx == null ? "overflow-hidden" : "overflow-y-auto")}>
        {children}
      </div>
    </section>
  );
}
