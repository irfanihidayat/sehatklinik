import type { Metadata } from "next";
import Link from "next/link";
import { Building2, FileText, HelpCircle, Home } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Website CMS" };

const sections = [
  { href: "/admin/cms/beranda", icon: Home, title: "Beranda", text: "Hero, gambar utama, dan keunggulan klinik." },
  { href: "/admin/cms/pages", icon: FileText, title: "Halaman", text: "Tentang, syarat & ketentuan, privasi, dan halaman lain." },
  { href: "/admin/cms/faq", icon: HelpCircle, title: "FAQ", text: "Pertanyaan yang sering diajukan." },
  { href: "/admin/cms/klinik", icon: Building2, title: "Info klinik & SEO", text: "Kontak, alamat, jam operasional, dan metadata situs." },
];

export default function CmsHomePage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Website CMS" description="Kelola konten website publik. Perubahan tampil setelah disimpan/dipublikasikan." />
      <div className="grid gap-4 sm:grid-cols-2">
        {sections.map(({ href, icon: Icon, title, text }) => (
          <Link prefetch={false} key={href} href={href} className="group rounded-[var(--radius-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Card className="h-full transition-shadow group-hover:shadow-md">
              <CardContent className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mint text-primary">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="font-semibold group-hover:text-primary">{title}</p>
                  <p className="text-sm text-muted">{text}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
