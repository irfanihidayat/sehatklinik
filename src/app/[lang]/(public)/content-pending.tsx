import { FileText } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { getI18n } from "@/i18n/server";

/** Placeholder jujur untuk halaman yang kontennya akan dikelola CMS (Fase 3). */
export async function ContentPending({ title, intro }: { title: string; intro: string }) {
  const { t } = await getI18n();
  return (
    <section className="mx-auto max-w-6xl space-y-8 px-4 py-12">
      <div className="max-w-2xl space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted">{intro}</p>
      </div>
      <EmptyState
        icon={FileText}
        title={t.cms.pendingTitle}
        description={t.cms.pendingDesc}
      />
    </section>
  );
}
