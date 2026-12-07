import { Star } from "lucide-react";

export default function Stars({ value, size = 14, className = "" }: { value: number; size?: number; className?: string }) {
  const n = Math.round(value);
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${value} yıldız`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} fill={i <= n ? "currentColor" : "none"} strokeWidth={1.6} />
      ))}
    </span>
  );
}
