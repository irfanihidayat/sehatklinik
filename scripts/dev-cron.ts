/**
 * Penjadwal cron LOKAL untuk pengembangan: memanggil endpoint cron setiap 60 detik.
 *   npm run cron:dev            (server harus berjalan di APP_URL, default http://localhost:3000)
 *
 * PERHATIAN: dengan token WhatsApp aktif, pengingat untuk booking di database akan benar-benar terkirim.
 * Jalankan server dengan WHATSAPP_DRY_RUN=true bila database berisi data uji/nomor rekaan.
 * Di production gunakan penjadwal platform (lihat README "Cron").
 */
const base = (process.env.CRON_BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const secret = process.env.CRON_SECRET;
if (!secret || secret.length < 16) {
  console.error("CRON_SECRET belum diisi di .env.local (min. 16 karakter).");
  process.exit(1);
}
const jobs = ["/api/cron/booking-expiration", "/api/cron/appointment-reminders"];

async function tick() {
  for (const path of jobs) {
    try {
      const res = await fetch(base + path, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
      const body = await res.text();
      console.log(new Date().toISOString(), path, res.status, body.slice(0, 300));
    } catch (e) {
      console.error(new Date().toISOString(), path, "gagal:", (e as Error).message);
    }
  }
}

console.log(`cron:dev → ${base} (tiap 60 detik). Ctrl+C untuk berhenti.`);
await tick();
setInterval(tick, 60_000);

export {};
