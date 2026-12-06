import { BookMarked } from 'lucide-react';

interface HeaderProps {
  bitacoraCount: number;
  onOpenBitacora: () => void;
  onGoHome: () => void;
  onScrollToGuide: () => void;
}

export function Header({
  bitacoraCount,
  onOpenBitacora,
  onGoHome,
  onScrollToGuide,
}: HeaderProps) {
  return (
    <header className="border-b border-stone-200 bg-[#FAF8F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4 lg:px-10">
        <a
          href="#inicio"
          onClick={(e) => {
            e.preventDefault();
            onGoHome();
          }}
          className="cursor-pointer rounded-sm whitespace-nowrap font-serif text-lg font-semibold tracking-tight text-stone-900 transition-colors hover:text-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] shrink-0"
        >
          Observatorio Comunitario
        </a>

        <div className="flex items-center gap-7">
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center text-sm font-medium text-stone-600"
          >
            <button
              type="button"
              onClick={onScrollToGuide}
              className="hover:text-stone-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-sm"
            >
              Orientación
            </button>
          </nav>
          <button
            type="button"
            onClick={onOpenBitacora}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#172D6E] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2"
          >
            <BookMarked className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Mi bitácora</span>
            <span className="font-mono text-xs tabular-nums opacity-90">({bitacoraCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
