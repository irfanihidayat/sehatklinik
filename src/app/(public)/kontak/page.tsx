import type { Metadata } from "next";
import { ContentPending } from "../content-pending";

export const metadata: Metadata = { title: "Kontak" };

export default function Page() {
  return <ContentPending title="Kontak" intro="Alamat, telepon, dan jam operasional klinik." />;
}
