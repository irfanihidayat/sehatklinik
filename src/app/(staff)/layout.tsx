import type { Metadata } from "next";
import { getSettings } from "@/features/public/queries";
import { RootDocument } from "@/components/layout/root-document";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { seo, clinic } = await getSettings();
  return {
    title: { default: seo.title, template: `%s · ${clinic.name}` },
    description: seo.description,
  };
}

/** Root layout panel staf (Admin, Resepsionis, Dokter) — hanya Bahasa Indonesia. */
export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument lang="id">{children}</RootDocument>;
}
