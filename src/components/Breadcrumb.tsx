import { Link } from "react-router-dom";

export default function Breadcrumb({ items }: { items: { to?: string; label: string }[] }) {
  return (
    <nav aria-label="breadcrumb" className="text-[11px] tracking-[0.12em] uppercase text-mute mb-4">
      {items.map((x, i) => (
        <span key={`${x.label}-${i}`}>
          {i > 0 && <span> / </span>}
          {x.to ? <Link to={x.to}>{x.label}</Link> : <span className="text-forest">{x.label}</span>}
        </span>
      ))}
    </nav>
  );
}
