"use client";

import { Search, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Search by shop name. Debounced into the URL by the parent. */
export function SearchBar({
  value,
  onChange,
  trailing,
  className,
}: {
  value: string;
  onChange: (q: string) => void;
  trailing?: ReactNode;
  className?: string;
}) {
  // Local text so typing feels instant; parent updates the URL.
  const [text, setText] = useState(value);
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    setText(value);
  }
  // Debounce URL updates while typing.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    if (text === synced) return;
    const id = window.setTimeout(() => onChangeRef.current(text), 250);
    return () => window.clearTimeout(id);
  }, [text, synced]);
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onChange(text);
      }}
      className={cn("flex h-12 items-center gap-2 rounded-full bg-background pr-1.5 pl-4 shadow-md ring-1 ring-black/10", className)}
    >
      <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      <label htmlFor="shop-search" className="sr-only">
        Search laundry shops
      </label>
      <input
        id="shop-search"
        type="search"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
        placeholder="Search laundry shops"
        autoComplete="off"
        className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText("");
            onChange("");
          }}
          aria-label="Clear search"
          className="inline-flex size-9 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <X className="size-4" />
        </button>
      )}
      {trailing}
    </form>
  );
}
