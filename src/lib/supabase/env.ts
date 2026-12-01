function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Environment variable ${name} belum diisi. Lihat .env.example.`);
  return value;
}

// NEXT_PUBLIC_* harus dibaca secara literal agar di-inline oleh bundler.
export const supabaseUrl = () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabaseAnonKey = () =>
  required("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
