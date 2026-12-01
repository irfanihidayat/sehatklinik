import type { NextConfig } from "next";

const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : undefined;

/*
 * Security headers (docs/TRD.md §10). CSP mengizinkan Snap Midtrans (script + iframe pembayaran, termasuk
 * halaman 3DS bank → frame-src https:). 'unsafe-inline' untuk script/style diperlukan oleh skrip inline Next.js
 * pada halaman yang di-prerender (nonce menonaktifkan prerender). Tidak ada dangerouslySetInnerHTML di aplikasi.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://app.sandbox.midtrans.com https://app.midtrans.com https://api.sandbox.midtrans.com https://api.midtrans.com",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://*.midtrans.com${supabaseHost ? ` https://${supabaseHost}` : ""}`,
  "font-src 'self' data:",
  `connect-src 'self' https://*.midtrans.com${supabaseHost ? ` https://${supabaseHost}` : ""}`,
  "frame-src 'self' https:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://*.midtrans.com",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://app.sandbox.midtrans.com\" \"https://app.midtrans.com\")" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Upload gambar CMS maks 2 MB (+ overhead multipart). Validasi ukuran tetap dilakukan di server action.
    serverActions: { bodySizeLimit: "2.5mb" },
  },
  images: {
    // Hanya gambar dari bucket media publik Supabase project ini.
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/public-media/**" }]
      : [],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
