import type { Metadata } from "next";
import { ContentPending } from "../content-pending";

export const metadata: Metadata = { title: "Dokter" };

export default function Page() {
  return <ContentPending title="Dokter" intro="Profil dokter, spesialisasi, dan jadwal praktik." />;
}
