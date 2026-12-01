import { parseContent } from "@/features/cms/content";

/** Render konten CMS. Tidak memakai dangerouslySetInnerHTML: semua teks di-escape oleh React. */
export function ContentBlocks({ source }: { source: string }) {
  const blocks = parseContent(source);
  return (
    <div className="space-y-4 leading-relaxed text-foreground/90">
      {blocks.map((b, i) => {
        if (b.type === "heading") {
          return b.level === 2 ? (
            <h2 key={i} className="pt-4 text-xl font-bold tracking-tight text-foreground">{b.text}</h2>
          ) : (
            <h3 key={i} className="pt-2 text-lg font-semibold text-foreground">{b.text}</h3>
          );
        }
        if (b.type === "list") {
          return (
            <ul key={i} className="list-disc space-y-1 pl-6">
              {b.items.map((item, j) => <li key={j}>{item}</li>)}
            </ul>
          );
        }
        return <p key={i} className="whitespace-pre-line">{b.text}</p>;
      })}
    </div>
  );
}
