import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  Flag,
  MapPin,
  RotateCcw,
  RefreshCcw,
} from "lucide-react";

/** Pick an arrow icon from the instruction text (works for ORS and OSRM wording). */
export function ManeuverIcon({ instruction, isArrival, className }: { instruction: string; isArrival?: boolean; className?: string }) {
  const t = instruction.toLowerCase();
  const Icon = isArrival || t.startsWith("arrive")
    ? Flag
    : /u-?turn/.test(t)
      ? RotateCcw
      : /roundabout/.test(t)
        ? RefreshCcw
        : /slight left|keep left|sharp left/.test(t)
          ? ArrowUpLeft
          : /slight right|keep right|sharp right/.test(t)
            ? ArrowUpRight
            : /\bleft\b/.test(t)
              ? ArrowLeft
              : /\bright\b/.test(t)
                ? ArrowRight
                : /^head/.test(t)
                  ? MapPin
                  : ArrowUp;
  return <Icon className={className} aria-hidden />;
}
