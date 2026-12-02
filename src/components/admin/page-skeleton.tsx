import { Skeleton } from "@/components/ui/skeleton";

type Variant = "table" | "dashboard" | "grid" | "form";

/**
 * Kerangka halaman admin yang tampil seketika saat menu diklik (loading.tsx / fallback Suspense).
 * Judul asli ditampilkan langsung agar pengguna tahu halaman sudah berpindah.
 */
export function PageSkeleton({ title, variant = "table" }: { title: string; variant?: Variant }) {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <span className="sr-only">Memuat {title}…</span>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p aria-hidden className="text-2xl font-bold tracking-tight">{title}</p>
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        {variant === "table" ? <Skeleton className="h-10 w-36" /> : null}
      </div>
      {variant === "table" ? <TableSkeleton /> : null}
      {variant === "dashboard" ? <DashboardSkeleton /> : null}
      {variant === "grid" ? <GridSkeleton /> : null}
      {variant === "form" ? <FormSkeleton /> : null}
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="flex justify-end"><Skeleton className="h-9 w-40" /></div>
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
        <div className="flex gap-4 bg-mint/60 px-4 py-3">
          {[24, 18, 14, 14, 12].map((w, i) => <Skeleton key={i} className="h-3" style={{ width: `${w}%` }} />)}
        </div>
        {Array.from({ length: 6 }, (_, r) => (
          <div key={r} className="flex items-center gap-4 border-t border-border px-4 py-4">
            <Skeleton className="h-4 w-4 shrink-0 rounded" />
            {[24, 18, 14, 14, 10].map((w, i) => <Skeleton key={i} className="h-4" style={{ width: `${w}%` }} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-8 w-1/3" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-5">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-full" />
        </div>
      ))}
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-5 rounded-[var(--radius-card)] border border-border bg-surface p-6" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
      <div className="flex justify-end"><Skeleton className="h-10 w-28" /></div>
    </div>
  );
}
