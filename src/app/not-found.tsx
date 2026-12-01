import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 items-center p-6">
      <EmptyState
        icon={SearchX}
        title="Halaman tidak ditemukan"
        description="Alamat yang Anda buka tidak tersedia."
        action={<Link href="/" className={buttonVariants()}>Ke beranda</Link>}
        className="w-full"
      />
    </div>
  );
}
