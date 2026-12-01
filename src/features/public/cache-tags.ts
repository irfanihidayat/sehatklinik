/** Tag cache untuk konten publik; di-invalidasi oleh server action admin via updateTag(). */
export const TAGS = {
  settings: "cms-settings",
  pages: "cms-pages",
  page: (slug: string) => `cms-page-${slug}`,
  faqs: "cms-faqs",
  services: "catalog-services",
  doctors: "catalog-doctors",
  rules: "clinic-rules",
} as const;
