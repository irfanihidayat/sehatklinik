import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonCva = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-deep",
        secondary: "bg-mint text-primary-deep hover:bg-[#d8f0e5]",
        outline: "border border-border bg-surface text-foreground hover:bg-mint",
        ghost: "text-foreground hover:bg-mint",
        danger: "bg-danger text-white hover:bg-[#b42318]",
      },
      size: {
        sm: "h-9 px-3",
        md: "h-10 px-4",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

/** Kelas tombol; `className` tambahan di-merge (tailwind-merge) sehingga override seperti `hidden`/`rounded-full` menang. */
export const buttonVariants = (props?: Parameters<typeof buttonCva>[0]) => cn(buttonCva(props));

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonCva>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
