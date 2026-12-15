/**
 * Telas abertas sem login (só a tela Entrar): centralizadas e enxutas, cabem inteiras na tela.
 */
export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-1 items-center justify-center bg-background px-6 py-6">
      <div className="w-full max-w-[420px]">{children}</div>
    </main>
  );
}
