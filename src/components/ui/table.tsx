import { cn } from "@/lib/utils";

/**
 * Wrapper dengan scroll horizontal aman di layar kecil (UI_UX_SPEC §3.17).
 * `relative` wajib: elemen `sr-only` (position: absolute) di dalam tabel harus terkurung
 * di wrapper ini, bukan diposisikan relatif ke dokumen (menyebabkan scroll horizontal halaman).
 */
export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="relative w-full overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
      <table className={cn("w-full min-w-[640px] text-left text-sm", className)} {...props} />
    </div>
  );
}
export function THead(props: React.ComponentProps<"thead">) {
  return <thead className="bg-mint/60 text-xs uppercase tracking-wide text-muted" {...props} />;
}
export function TBody(props: React.ComponentProps<"tbody">) {
  return <tbody className="divide-y divide-border" {...props} />;
}
export function TR(props: React.ComponentProps<"tr">) {
  return <tr {...props} />;
}
export function TH({ className, ...props }: React.ComponentProps<"th">) {
  return <th scope="col" className={cn("px-4 py-3 font-semibold", className)} {...props} />;
}
export function TD({ className, ...props }: React.ComponentProps<"td">) {
  return <td className={cn("px-4 py-3", className)} {...props} />;
}
