import { Bookmark, BookmarkCheck, ExternalLink, Landmark, MapPinned } from 'lucide-react';
import type { PublicPolicy } from '../types';

interface PolicyCardProps {
  policy: PublicPolicy;
  isSaved: boolean;
  onToggleSave: (policy: PublicPolicy) => void;
}

export function PolicyCard({ policy, isSaved, onToggleSave }: PolicyCardProps) {
  return (
    <article className="rounded-xl border border-stone-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(28,25,23,0.04)] transition-colors hover:border-stone-300 md:p-8">
      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
        <Landmark className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
        <span className="font-medium text-stone-700">{policy.ministerioResponsable}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">{policy.horizonteTemporal}</span>
      </div>

      <h3 className="mt-3 font-serif text-xl font-semibold leading-snug text-stone-900 text-balance md:text-2xl">
        {policy.nombrePolitica}
      </h3>

      <div className="mt-5 grid grid-cols-1 gap-6 border-t border-stone-200/80 pt-5 md:grid-cols-2">
        <div>
          <h4 className="text-sm font-semibold text-stone-900">Ejes estratégicos</h4>
          <ul className="mt-3 space-y-2.5">
            {policy.ejesEstrategicos.map((axis, index) => (
              <li key={`${axis}-${index}`} className="flex items-start gap-2.5 text-sm leading-relaxed text-stone-700">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1E3A8A]" aria-hidden="true" />
                <span>{axis}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:border-l md:border-stone-200/80 md:pl-6">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
            <MapPinned className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
            Alcance territorial
          </h4>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">{policy.alcanceTerritorial}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-4 border-t border-stone-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-500">
          <span className="font-medium text-stone-600">Fuentes oficiales:</span>
          {policy.fuentes.map((source, index) => (
            <a
              key={`${source.uri}-${index}`}
              href={source.uri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-[220px] items-center gap-1 text-[#1E3A8A] hover:underline underline-offset-2"
              title={source.title}
            >
              <span className="truncate">{source.title}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(policy)}
          aria-pressed={isSaved}
          className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
            isSaved
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              : 'border border-stone-300 bg-[#FAF8F5] text-stone-900 hover:border-[#1E3A8A] hover:text-[#1E3A8A]'
          }`}
        >
          {isSaved ? (
            <>
              <BookmarkCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Guardado en bitácora</span>
            </>
          ) : (
            <>
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              <span>Guardar en mi bitácora</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
