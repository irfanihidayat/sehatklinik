"use client";

import NextLink from "next/link";
import { useI18n } from "@/i18n/client";

/** next/link yang otomatis menambahkan prefix bahasa (/en) pada href internal. */
export default function Link({ href, ...props }: React.ComponentProps<typeof NextLink>) {
  const { href: localize } = useI18n();
  return <NextLink href={typeof href === "string" ? localize(href) : href} {...props} />;
}
