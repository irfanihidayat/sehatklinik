import { PublicFooter } from "./public-footer";
import { PublicHeader } from "./public-header";

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PublicHeader />
      <main id="konten" className="flex-1">{children}</main>
      <PublicFooter />
    </>
  );
}
