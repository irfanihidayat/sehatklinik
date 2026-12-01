export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Nilai input non-rahasia yang dikembalikan agar form tidak kosong setelah gagal validasi. */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };
