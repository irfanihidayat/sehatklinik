"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { homeForRole, safeNextPath, type AppRole } from "@/lib/auth/roles";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validations/auth";
import type { FormState } from "./form-state";
import { localizePath, splitLocale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/request";
import { clientIp, rateLimit, TOO_MANY } from "@/server/rate-limit";

function fieldErrors(error: z.ZodError): FormState {
  return {
    status: "error",
    message: "Periksa kembali isian Anda.",
    fieldErrors: z.flattenError(error).fieldErrors as FormState["fieldErrors"],
  };
}

async function appOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  // Di production jangan pernah membentuk tautan email dari header Host (dapat dipalsukan).
  if (process.env.NODE_ENV === "production") throw new Error("NEXT_PUBLIC_APP_URL wajib diisi di production.");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) return { ...fieldErrors(parsed.error), values };
  const ip = await clientIp();
  if (!(await rateLimit("loginIp", ip)) || !(await rateLimit("loginEmail", parsed.data.email))) {
    return { status: "error", message: TOO_MANY, values };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    // Pesan generik: jangan bocorkan apakah email terdaftar.
    const unconfirmed = error?.code === "email_not_confirmed";
    return {
      status: "error",
      message: unconfirmed ? "Email belum dikonfirmasi. Periksa kotak masuk Anda." : "Email atau kata sandi salah.",
      values,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return { status: "error", message: "Akun tidak aktif. Hubungi admin klinik.", values };
  }

  const role = profile.role as AppRole;
  const rawNext = safeNextPath(formData.get("next"));
  const locale = await getRequestLocale();
  // Path tanpa prefix bahasa untuk pengecekan; hasil redirect diberi prefix bahasa aktif.
  const next = rawNext ? splitLocale(rawNext.split("?")[0]).path + rawNext.slice(rawNext.split("?")[0].length) : null;
  // Kembali ke halaman asal hanya bila masih dalam area role tsb (pasien juga boleh ke alur booking).
  const allowed = next && (next.startsWith(homeForRole(role)) || (role === "PATIENT" && /^\/booking(\?|$)/.test(next)));
  redirect(localizePath(locale, allowed ? next : homeForRole(role)));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(
    ["fullName", "phone", "email", "password", "confirmPassword"].map((k) => [k, formData.get(k) ?? ""]),
  );
  const values = { fullName: String(raw.fullName), phone: String(raw.phone), email: String(raw.email) };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { ...fieldErrors(parsed.error), values };
  if (!(await rateLimit("signupIp", await clientIp()))) return { status: "error", message: TOO_MANY, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Hanya data identitas; role TIDAK pernah dikirim dari sini (lihat trigger handle_new_user).
      data: { full_name: parsed.data.fullName, phone: parsed.data.phone },
      emailRedirectTo: `${await appOrigin()}/auth/confirm?next=${localizePath(await getRequestLocale(), "/patient")}`,
    },
  });
  if (error) {
    return { status: "error", message: "Pendaftaran gagal. Coba lagi beberapa saat lagi.", values };
  }
  if (data.session) redirect(localizePath(await getRequestLocale(), "/patient"));
  return {
    status: "success",
    message: "Pendaftaran berhasil. Silakan cek email Anda untuk konfirmasi akun sebelum masuk.",
  };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(localizePath(await getRequestLocale(), "/masuk"));
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { ...fieldErrors(parsed.error), values: { email: String(formData.get("email") ?? "") } };

  // Saat dibatasi tetap balas pesan yang sama (tidak membocorkan keberadaan akun), tanpa mengirim email.
  if (!(await rateLimit("resetIp", await clientIp())) || !(await rateLimit("resetEmail", parsed.data.email))) {
    return { status: "success", message: "Jika email terdaftar, tautan reset kata sandi telah dikirim." };
  }
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await appOrigin()}/auth/confirm?next=${localizePath(await getRequestLocale(), "/reset-password")}`,
  });
  // Selalu respons sama untuk mencegah enumerasi akun.
  return { status: "success", message: "Jika email terdaftar, tautan reset kata sandi telah dikirim." };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return fieldErrors(parsed.error);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) {
    return { status: "error", message: "Sesi reset tidak valid atau kedaluwarsa. Minta tautan baru." };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: "error", message: "Gagal memperbarui kata sandi. Coba lagi." };
  return { status: "success", message: "Kata sandi berhasil diperbarui." };
}
