import { Bookmark, BookmarkCheck, ExternalLink, Scale, ShieldAlert } from 'lucide-react';
import type { LegalNorm } from '../types';

interface LegalCardProps {
  norm: LegalNorm;
  isSaved: boolean;
  onToggleSave: (norm: LegalNorm) => void;
}

export function LegalCard({ norm, isSaved, onToggleSave }: LegalCardProps) {
  return (
    <article className="rounded-xl border border-stone-200/90 bg-white p-6 md:p-8 shadow-[0_1px_3px_rgba(28,25,23,0.04)] transition-colors hover:border-stone-300">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
          <Scale className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
          <span className="font-medium text-stone-700">{norm.tipoNorma}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{norm.anioOPublicacion}</span>
        </div>
      </div>

      <h3 className="mt-2.5 font-serif text-xl md:text-2xl font-semibold leading-snug text-stone-900 text-balance">
        {norm.nombreNorma}
      </h3>

      <p className="mt-3 text-[15px] leading-relaxed text-stone-700 max-w-4xl">
        {norm.resumen}
      </p>

      <div className="mt-6 grid grid-cols-1 gap-6 border-t border-stone-200/80 pt-6 md:grid-cols-2">
        <div>
          <h4 className="text-sm font-semibold text-stone-900">
            Derechos y obligaciones que establece
          </h4>
          <ul className="mt-3 space-y-2.5">
            {norm.derechosObligaciones.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-sm leading-relaxed text-stone-700"
              >
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1E3A8A]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:border-l md:border-stone-200/80 md:pl-6">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
            <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>Sanciones y mecanismos de exigibilidad</span>
          </h4>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">
            {norm.sanciones}
          </p>

          {norm.relevanciaComunitaria ? (
            <div className="mt-4 pt-4 border-t border-stone-100">
              <p className="text-xs font-semibold text-stone-600">
                Pertinencia en Psicología Comunitaria
              </p>
              <p className="mt-1 text-sm leading-relaxed text-stone-600">
                {norm.relevanciaComunitaria}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-4 border-t border-stone-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-500">
          {norm.fuentes.length > 0 ? (
            <>
              <span className="font-medium text-stone-600">Fuentes consultadas:</span>
              {norm.fuentes.map((fuente, i) => (
                <a
                  key={fuente.uri + i}
                  href={fuente.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline underline-offset-2 max-w-[220px] truncate"
                  title={fuente.title}
                >
                  <span className="truncate">{fuente.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </>
          ) : (
            <span>Normativa chilena verificada mediante búsqueda documental</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(norm)}
          aria-pressed={isSaved}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
            isSaved
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              : 'border border-stone-300 bg-[#FAF8F5] text-stone-900 hover:border-[#1E3A8A] hover:text-[#1E3A8A]'
          }`}
        >
          {isSaved ? (
            <>
              <BookmarkCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Guardado en bitácora</span>
            </>
          ) : (
            <>
              <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Guardar en mi bitácora</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
