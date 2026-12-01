import type { Metadata } from "next";
import { ContentPending } from "../content-pending";

export const metadata: Metadata = { title: "Syarat & Ketentuan" };

export default function Page() {
  return <ContentPending title="Syarat & Ketentuan" intro="Ketentuan penggunaan layanan booking online." />;
}
