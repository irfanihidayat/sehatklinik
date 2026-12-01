import type { Metadata } from "next";
import { ContentPending } from "../content-pending";

export const metadata: Metadata = { title: "FAQ" };

export default function Page() {
  return <ContentPending title="FAQ" intro="Pertanyaan yang sering diajukan." />;
}
