import Link from "next/link";
import { legalNav, publicNav } from "@/config/site";
import { getSettings } from "@/features/public/queries";
import { Logo } from "./logo";

export async function PublicFooter() {
  const { clinic, seo } = await getSettings();
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div className="space-y-3">
          <Logo />
          <p className="text-sm text-muted">{seo.description}</p>
          {clinic.address ? <p className="whitespace-pre-line text-sm text-muted">{clinic.address}</p> : null}
        </div>
        <nav aria-label="Navigasi footer">
          <p className="mb-3 text-sm font-semibold">Klinik</p>
          <ul className="space-y-2 text-sm text-muted">
            {publicNav.map((i) => (
              <li key={i.href}><Link href={i.href} className="hover:text-primary">{i.title}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Informasi legal">
          <p className="mb-3 text-sm font-semibold">Legal</p>
          <ul className="space-y-2 text-sm text-muted">
            {legalNav.map((i) => (
              <li key={i.href}><Link href={i.href} className="hover:text-primary">{i.title}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="border-t border-border py-4 text-center text-xs text-muted">
        Zona waktu klinik: Asia/Jakarta (WIB)
      </p>
    </footer>
  );
}
