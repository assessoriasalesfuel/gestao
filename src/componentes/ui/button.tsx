import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Loader2Icon } from "lucide-react";
import { Slot } from "radix-ui";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-all outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/40 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        /** Ação principal da tela (azul da marca). */
        default: "bg-primary text-primary-foreground hover:bg-marca-azul-profundo",
        /** Degradê da marca: só em momentos especiais (ex.: botão "Entrar" do login). */
        marca:
          "bg-degrade-marca text-white shadow-[0_6px_20px_rgb(11_107_255/0.28)] hover:brightness-105",
        /** Ação secundária. */
        secondary: "bg-secondary text-secondary-foreground hover:bg-[#dfe3eb]",
        /** Ação alternativa com contorno. */
        outline: "border-border bg-card text-foreground hover:bg-muted",
        /** Ação discreta (ex.: "Cancelar"). */
        ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
        /** Ação perigosa (ex.: "Excluir", "Cancelar contrato"). */
        destructive:
          "bg-destructive text-white hover:bg-[#b82f34] focus-visible:ring-destructive/30",
        link: "text-accent-foreground underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 gap-2 px-4",
        sm: "h-9 gap-1.5 rounded-md px-3 text-sm",
        lg: "h-12 gap-2 rounded-xl px-6 text-base",
        icon: "size-10",
        "icon-sm": "size-8 rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  carregando = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Mostra o indicador de carregamento e bloqueia novos cliques. */
    carregando?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      {...props}
    >
      {carregando && !asChild ? (
        <>
          <Loader2Icon className="animate-spin" aria-hidden />
          {children}
        </>
      ) : (
        children
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
