import { Bookmark, BookmarkCheck, ExternalLink, GraduationCap } from 'lucide-react';
import type { ProgramEvaluation } from '../types';

interface EvaluationCardProps {
  evaluation: ProgramEvaluation;
  isSaved: boolean;
  onToggleSave: (evaluation: ProgramEvaluation) => void;
}

export function EvaluationCard({
  evaluation,
  isSaved,
  onToggleSave,
}: EvaluationCardProps) {
  return (
    <article className="rounded-xl border border-stone-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(28,25,23,0.04)] transition-colors hover:border-stone-300 md:p-8">
      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
        <GraduationCap className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
        <span className="font-medium text-stone-700">{evaluation.institucionEvaluadora}</span>
        <span aria-hidden="true">·</span>
        <span>{evaluation.tipoEvaluacion}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">{evaluation.anioEvaluacion}</span>
      </div>

      <h3 className="mt-3 font-serif text-xl font-semibold leading-snug text-stone-900 text-balance md:text-2xl">
        {evaluation.nombreProyecto}
      </h3>

      <div className="mt-5 border-t border-stone-200/80 pt-5">
        <h4 className="text-sm font-semibold text-stone-900">Resultados y hallazgos principales</h4>
        <p className="mt-2 max-w-4xl text-[15px] leading-relaxed text-stone-700">
          {evaluation.hallazgosPrincipales}
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-4 border-t border-stone-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-500">
          <span className="font-medium text-stone-600">Fuentes de consulta:</span>
          {evaluation.fuentes.map((source, index) => (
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
          onClick={() => onToggleSave(evaluation)}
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
