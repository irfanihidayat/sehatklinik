import type { Metadata } from "next";
import { ContentPending } from "../content-pending";

export const metadata: Metadata = { title: "Tentang Klinik" };

export default function Page() {
  return <ContentPending title="Tentang Klinik" intro="Informasi mengenai klinik kami." />;
}
