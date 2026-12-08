import Link from "@/components/i18n/link";
import { SearchX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getI18n } from "@/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 items-center p-6">
      <EmptyState
        icon={SearchX}
        title={t.notFound.title}
        description={t.notFound.desc}
        action={<Link href="/" className={buttonVariants()}>{t.notFound.home}</Link>}
        className="w-full"
      />
    </div>
  );
}
