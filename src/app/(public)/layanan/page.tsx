import type { Metadata } from "next";
import { ContentPending } from "../content-pending";

export const metadata: Metadata = { title: "Layanan" };

export default function Page() {
  return <ContentPending title="Layanan" intro="Daftar layanan klinik beserta durasi dan tarif." />;
}
