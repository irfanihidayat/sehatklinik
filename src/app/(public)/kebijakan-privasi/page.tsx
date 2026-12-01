import type { Metadata } from "next";
import { ContentPending } from "../content-pending";

export const metadata: Metadata = { title: "Kebijakan Privasi" };

export default function Page() {
  return <ContentPending title="Kebijakan Privasi" intro="Cara kami mengelola dan melindungi data pribadi Anda." />;
}
