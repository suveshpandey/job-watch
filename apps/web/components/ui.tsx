"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";

type Tone = "gray" | "green" | "blue" | "amber" | "red" | "indigo" | "purple";

/** Minimal badges: neutral by default, a subtle accent for highlights, muted semantic tints for status only. */
export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: Tone }) {
  const tones: Record<Tone, string> = {
    gray: "bg-subtle text-muted",
    blue: "bg-primary/10 text-primary",
    indigo: "bg-primary/10 text-primary",
    purple: "bg-primary/10 text-primary",
    green: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    amber: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    red: "bg-red-500/10 text-red-700 dark:text-red-400",
  };
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-lg border border-line bg-subtle font-semibold text-fg/70"
      style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {name.trim()[0]?.toUpperCase()}
    </span>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`rounded-full border px-3.5 py-1 text-sm font-medium transition-colors ${active ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface text-muted hover:bg-subtle hover:text-fg"}`}>
      {children}
    </button>
  );
}

export type Option = { value: string; label: string; count?: number };

/** Searchable multi-select popover. */
export function MultiSelect({ label, options, selected, onChange }: { label: string; options: Option[]; selected: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="field flex w-full items-center justify-between text-left hover:bg-subtle">
        <span className="flex items-center gap-2 truncate">
          <span className={selected.length ? "text-fg" : "text-muted"}>{label}</span>
          {selected.length > 0 && <span className="rounded bg-primary px-1.5 text-xs font-medium text-primary-fg">{selected.length}</span>}
        </span>
        <ChevronDown size={16} className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full min-w-56 rounded-lg border border-line bg-surface p-1.5 shadow-lg shadow-black/5">
          {options.length > 8 && <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${label.toLowerCase()}…`} className="field mb-1.5 w-full py-1.5" />}
          <div className="max-h-64 overflow-y-auto">
            {shown.length === 0 && <p className="px-2 py-1.5 text-sm text-muted">No matches</p>}
            {shown.map((o) => {
              const on = selected.includes(o.value);
              return (
                <button key={o.value} type="button" onClick={() => toggle(o.value)} role="checkbox" aria-checked={on}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-subtle">
                  <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${on ? "border-primary bg-primary text-primary-fg" : "border-line"}`}>{on && <Check size={12} strokeWidth={3} />}</span>
                  <span className="flex-1 truncate">{o.label}</span>
                  {o.count !== undefined && <span className="text-xs text-muted">{o.count}</span>}
                </button>
              );
            })}
          </div>
          {selected.length > 0 && <button type="button" className="mt-1 w-full rounded-md py-1.5 text-center text-xs font-medium text-muted hover:bg-subtle hover:text-fg" onClick={() => onChange([])}>Clear selection</button>}
        </div>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line p-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Loading() {
  return <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted"><Loader2 size={16} className="animate-spin" aria-hidden /> Loading…</p>;
}
