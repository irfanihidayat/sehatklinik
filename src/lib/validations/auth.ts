import { z } from "zod";

const email = z.email("Format email tidak valid.").max(254).transform((v) => v.trim().toLowerCase());
const password = z.string().min(8, "Kata sandi minimal 8 karakter.").max(72, "Kata sandi maksimal 72 karakter.");

/** Normalisasi nomor Indonesia: 08xx → +628xx. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .transform((v) => (v.startsWith("0") ? `+62${v.slice(1)}` : v))
  .pipe(z.string().regex(/^\+?[0-9]{8,16}$/, "Nomor telepon tidak valid."));

export const signInSchema = z.object({ email, password: z.string().min(1, "Kata sandi wajib diisi.") });

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
    phone: phoneSchema,
    email,
    password,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi tidak sama.",
  });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi tidak sama.",
  });
