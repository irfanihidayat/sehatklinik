import type { Metadata } from "next";
import { CalendarDays, ClipboardList, Wallet, TrendingUp } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Dashboard Admin" };

const metrics = [
  { icon: CalendarDays, label: "Appointment hari ini" },
  { icon: ClipboardList, label: "Total booking" },
  { icon: Wallet, label: "Pembayaran pending" },
  { icon: TrendingUp, label: "Pendapatan terkumpul" },
];

export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Ringkasan operasional klinik." />
      <Alert tone="info">Metrik akan terisi setelah modul booking dan pembayaran aktif.</Alert>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ icon: Icon, label }) => (
          <Card key={label}>
            <CardContent className="flex items-center gap-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint text-primary">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm text-muted">{label}</p>
                <p className="text-2xl font-bold" aria-label="Belum ada data">—</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <EmptyState title="Belum ada booking" description="Booking terbaru akan tampil di sini setelah modul booking aktif." />
    </div>
  );
}
