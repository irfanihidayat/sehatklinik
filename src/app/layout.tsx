import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { getSettings } from "@/features/public/queries";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { seo, clinic } = await getSettings();
  return {
    title: { default: seo.title, template: `%s · ${clinic.name}` },
    description: seo.description,
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
