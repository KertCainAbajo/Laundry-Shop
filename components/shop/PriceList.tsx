import type { Service } from "@/types";
import { formatServicePrice } from "@/lib/format";

export function PriceList({ services }: { services: Service[] }) {
  if (services.length === 0) return <p className="text-sm text-muted-foreground">No prices listed yet.</p>;
  return (
    <ul className="divide-y rounded-lg border">
      {services.map((s) => (
        <li key={s.id} className="flex items-baseline justify-between gap-3 px-3 py-2 text-sm">
          <span>{s.name}</span>
          <span className="shrink-0 font-medium tabular-nums">{formatServicePrice(s)}</span>
        </li>
      ))}
    </ul>
  );
}
