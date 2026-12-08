"use client";

import { useEffect } from "react";

/**
 * Animasi reveal (fade + naik) untuk elemen `[data-reveal]` saat masuk viewport.
 * - Tanpa JS / prefers-reduced-motion: konten tetap tampil normal.
 * - Elemen yang sudah terlihat saat halaman dibuka tidak disembunyikan (tanpa kedip).
 * - Urutan bertahap via `style={{ "--reveal-i": n }}`.
 */
export function RevealObserver() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const vh = window.innerHeight;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) el.classList.add("is-revealed");
    }
    root.classList.add("reveal-ready");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-revealed");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
    );
    els.filter((el) => !el.classList.contains("is-revealed")).forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      root.classList.remove("reveal-ready");
    };
  }, []);
  return <style dangerouslySetInnerHTML={{ __html: REVEAL_CSS }} />;
}

/* Disajikan bersama komponen (bukan globals.css) agar hanya dimuat di halaman yang memakainya. */
const REVEAL_CSS = `
@media (prefers-reduced-motion: no-preference) {
  .reveal-ready [data-reveal] {
    opacity: 0;
    transform: translateY(24px);
    transition: opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1), transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
    transition-delay: calc(var(--reveal-i, 0) * 90ms);
  }
  .reveal-ready [data-reveal="fade"] { transform: none; }
  .reveal-ready [data-reveal="zoom"] { transform: scale(0.96); }
  .reveal-ready [data-reveal="slide-left"] { transform: translateX(32px); }
  .reveal-ready [data-reveal].is-revealed { opacity: 1; transform: none; }

  /* Hero: fade-up bertahap saat halaman dibuka (CSS murni) */
  .hero-in > * { animation: hero-in 0.8s cubic-bezier(0.22, 1, 0.36, 1) both; }
  .hero-in > :nth-child(2) { animation-delay: 0.12s; }
  .hero-in > :nth-child(3) { animation-delay: 0.24s; }
  @keyframes hero-in { from { opacity: 0; transform: translateY(18px); } }

  /* Hero: parallax halus foto + teks memudar saat discroll (scroll-driven animation; browser tanpa dukungan tetap statis) */
  @supports (animation-timeline: view()) {
    .hero-scroll .hero-parallax {
      animation: hero-parallax linear both;
      animation-timeline: view();
      animation-range: exit 0% exit 100%;
    }
    .hero-scroll .hero-in {
      animation: hero-text-out linear both;
      animation-timeline: view();
      animation-range: exit 0% exit 80%;
    }
    @keyframes hero-parallax { to { transform: translateY(18%) scale(1.06); } }
    @keyframes hero-text-out { to { opacity: 0.2; transform: translateY(-40px); } }
  }
}
`;
