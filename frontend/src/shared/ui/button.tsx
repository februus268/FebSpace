import { LoaderCircle } from "lucide-react";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/shared/lib/utils";
import { Slot } from "radix-ui";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-medium leading-[1.2] whitespace-nowrap disabled:pointer-events-none focus-visible:ring-2 focus-visible:ring-ring",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-blue-700 hover:text-white min-h-[50px] px-6",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-blue-700 hover:text-white min-h-[50px] px-6",
        outline:
          "border bg-background hover:border-primary hover:text-primary aria-pressed:border-primary aria-pressed:text-primary min-h-[42px] px-4",
        ghost: "hover:bg-accent hover:text-accent-foreground px-3",
      },
      size: {
        default: "",
        icon: "size-11 min-h-0 p-0",
        sm: "min-h-8 px-3 text-xs",
      },
    },
    defaultVariants: { variant: "outline", size: "default" },
  },
);

function Button({
  className,
  variant = "outline",
  size = "default",
  asChild = false,
  loading = false,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    loading?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
      disabled={loading || props.disabled}
      aria-busy={loading || undefined}
    >
      {loading && !asChild ? <><LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />{children}</> : children}
    </Comp>
  );
}

export { Button, buttonVariants };
