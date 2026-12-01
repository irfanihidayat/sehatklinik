"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  CheckCircle2, Download, Eye, EyeOff, LayoutGrid, Power, PowerOff, RefreshCw, Send, Table2, Trash2, X,
  type LucideIcon,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { buildCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";

/** Nama ikon (string) karena fungsi/komponen tidak dapat melintasi batas server→klien. */
const ICONS = {
  check: CheckCircle2,
  power: Power,
  "power-off": PowerOff,
  eye: Eye,
  "eye-off": EyeOff,
  trash: Trash2,
  send: Send,
  refresh: RefreshCw,
} satisfies Record<string, LucideIcon>;
export type BulkIconName = keyof typeof ICONS;

export type DataColumn = { key: string; label: string; className?: string; hideInCard?: boolean };
export type DataRow = {
  id: string;
  /** Label aksesibel untuk checkbox baris, mis. nama atau kode. */
  label?: string;
  title: React.ReactNode;
  cells: Record<string, React.ReactNode>;
  selectable?: boolean;
  csv?: Record<string, string>;
};
export type BulkResult = { ok: number; failed: number; message?: string };
export type BulkAction = {
  key: string;
  label: string;
  icon: BulkIconName;
  variant?: "outline" | "danger" | "secondary";
  confirm?: string;
  action: (ids: string[]) => Promise<BulkResult>;
};

type View = "table" | "card";

function readView(key: string): View {
  try {
    return window.localStorage.getItem(`data-view:${key}`) === "card" ? "card" : "table";
  } catch {
    return "table";
  }
}

function HeaderCheckbox({ checked, indeterminate, onChange, disabled }: { checked: boolean; indeterminate: boolean; onChange: () => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label="Pilih semua"
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      className="h-4 w-4 accent-[var(--primary)]"
    />
  );
}

export function DataView({
  columns,
  rows,
  bulkActions = [],
  storageKey,
  csvFilename,
  emptyState,
}: {
  columns: DataColumn[];
  rows: DataRow[];
  bulkActions?: BulkAction[];
  storageKey: string;
  csvFilename?: string;
  emptyState?: React.ReactNode;
}) {
  const [view, setView] = useState<View>("table");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<{ tone: "success" | "warning" | "danger"; text: string } | null>(null);
  const [confirming, setConfirming] = useState<BulkAction | null>(null);
  const [pending, startTransition] = useTransition();

  // Baca preferensi setelah mount agar render server dan klien tetap sama.
  useEffect(() => {
    const saved = readView(storageKey);
    if (saved !== "table") setView(saved); // eslint-disable-line react-hooks/set-state-in-effect
  }, [storageKey]);

  // Buang pilihan yang barisnya sudah tidak ada (mis. setelah refresh data).
  const selectableIds = rows.filter((r) => r.selectable !== false).map((r) => r.id);
  const selectedIds = selectableIds.filter((id) => selected.has(id));
  const allSelected = selectableIds.length > 0 && selectedIds.length === selectableIds.length;
  const someSelected = selectedIds.length > 0 && !allSelected;

  function changeView(next: View) {
    setView(next);
    try {
      window.localStorage.setItem(`data-view:${storageKey}`, next);
    } catch {
      // Penyimpanan tidak tersedia; preferensi hanya berlaku sesi ini.
    }
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(selectableIds));

  function run(action: BulkAction) {
    const ids = selectedIds;
    setConfirming(null);
    setResult(null);
    startTransition(async () => {
      try {
        const r = await action.action(ids);
        const parts = [`${r.ok} berhasil`];
        if (r.failed) parts.push(`${r.failed} gagal`);
        const text = `${action.label}: ${parts.join(", ")}.${r.message ? ` ${r.message}` : ""}`;
        setResult({ tone: r.failed ? (r.ok ? "warning" : "danger") : "success", text });
        if (r.ok && !r.failed) setSelected(new Set());
      } catch {
        setResult({ tone: "danger", text: "Terjadi kesalahan. Coba lagi." });
      }
    });
  }

  function exportCsv() {
    const chosen = rows.filter((r) => selected.has(r.id) && r.csv);
    if (!chosen.length) return;
    const headers = Object.keys(chosen[0].csv!);
    const csv = buildCsv(headers, chosen.map((r) => headers.map((h) => r.csv![h] ?? "")));
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${csvFilename ?? storageKey}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (rows.length === 0 && emptyState) return <>{emptyState}</>;

  const hasCsv = rows.some((r) => r.csv);
  const cardColumns = columns.filter((c) => !c.hideInCard);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {view === "card" ? (
          <label className="flex items-center gap-2 text-sm">
            <HeaderCheckbox checked={allSelected} indeterminate={someSelected} onChange={toggleAll} disabled={!selectableIds.length || pending} />
            Pilih semua
          </label>
        ) : <span />}
        <div role="group" aria-label="Tampilan data" className="inline-flex rounded-xl border border-border bg-surface p-0.5">
          {([["table", "Tabel", Table2], ["card", "Kartu", LayoutGrid]] as const).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => changeView(v)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors",
                view === v ? "bg-mint text-primary-deep" : "text-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
      </div>

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-mint/50 px-3 py-2" role="region" aria-label="Aksi massal">
          <span className="text-sm font-semibold">{selectedIds.length} dipilih</span>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())} disabled={pending}>
            <X className="h-4 w-4" aria-hidden /> Batalkan pilihan
          </Button>
          <span className="ml-auto flex flex-wrap gap-2">
            {bulkActions.map((a) => {
              const Icon = ICONS[a.icon];
              return (
                <Button key={a.key} size="sm" variant={a.variant ?? "outline"} disabled={pending} onClick={() => (a.confirm ? setConfirming(a) : run(a))}>
                  <Icon className="h-4 w-4" aria-hidden /> {a.label}
                </Button>
              );
            })}
            {hasCsv ? (
              <Button size="sm" variant="outline" onClick={exportCsv} disabled={pending}>
                <Download className="h-4 w-4" aria-hidden /> Ekspor CSV
              </Button>
            ) : null}
          </span>
        </div>
      ) : null}

      {pending ? <p className="text-sm text-muted" role="status">Memproses…</p> : null}
      {result ? <Alert tone={result.tone}>{result.text}</Alert> : null}

      {view === "table" ? (
        <Table>
          <THead>
            <TR>
              <TH className="w-10">
                <HeaderCheckbox checked={allSelected} indeterminate={someSelected} onChange={toggleAll} disabled={!selectableIds.length || pending} />
              </TH>
              {columns.map((c) => <TH key={c.key} className={c.className}>{c.label}</TH>)}
            </TR>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.id} className={selected.has(r.id) ? "bg-mint/40" : undefined}>
                <TD className="w-10">
                  {r.selectable !== false ? (
                    <input type="checkbox" aria-label={`Pilih ${r.label ?? r.id}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} disabled={pending} className="h-4 w-4 accent-[var(--primary)]" />
                  ) : null}
                </TD>
                {columns.map((c) => <TD key={c.key} className={c.className}>{r.cells[c.key]}</TD>)}
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <li
              key={r.id}
              className={cn(
                "space-y-3 rounded-[var(--radius-card)] border bg-surface p-4 text-sm",
                selected.has(r.id) ? "border-primary bg-mint/30" : "border-border",
              )}
            >
              <div className="flex items-start gap-3">
                {r.selectable !== false ? (
                  <input type="checkbox" aria-label={`Pilih ${r.label ?? r.id}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} disabled={pending} className="mt-1 h-4 w-4 shrink-0 accent-[var(--primary)]" />
                ) : null}
                <div className="min-w-0 flex-1 font-semibold">{r.title}</div>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
                {cardColumns.map((c) => (
                  <div key={c.key} className="contents">
                    <dt className="text-xs uppercase tracking-wide text-muted">{c.label}</dt>
                    <dd className="min-w-0 break-words">{r.cells[c.key] ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={confirming !== null}
        onCancel={() => setConfirming(null)}
        onConfirm={() => confirming && run(confirming)}
        title={`${confirming?.label ?? ""} ${selectedIds.length} item?`}
        description={confirming?.confirm}
        confirmLabel={confirming?.label}
        destructive={confirming?.variant === "danger"}
        pending={pending}
      />
    </div>
  );
}
