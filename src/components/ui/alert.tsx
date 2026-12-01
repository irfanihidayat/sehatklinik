import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva("rounded-xl border px-4 py-3 text-sm", {
  variants: {
    tone: {
      info: "border-[#b2ddff] bg-info-surface text-info",
      success: "border-[#a6e3cc] bg-mint text-primary-deep",
      warning: "border-[#fedf89] bg-warning-surface text-warning",
      danger: "border-[#fecdca] bg-danger-surface text-danger",
    },
  },
  defaultVariants: { tone: "info" },
});

export function Alert({
  className,
  tone,
  title,
  children,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants> & { title?: string }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn(alertVariants({ tone }), className)} {...props}>
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? <div className={title ? "mt-1" : undefined}>{children}</div> : null}
    </div>
  );
}
