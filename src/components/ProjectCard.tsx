import {
  Archive,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Users,
} from 'lucide-react';
import type { CommunityProject } from '../types';

interface ProjectCardProps {
  project: CommunityProject;
  isSaved: boolean;
  onToggleSave: (project: CommunityProject) => void;
}

export function ProjectCard({ project, isSaved, onToggleSave }: ProjectCardProps) {
  const isActive = project.estado === 'En ejecución';
  const isTender = project.tipoIniciativa === 'Licitación / convenio adjudicado';

  return (
    <article className="rounded-xl border border-stone-200/90 bg-white p-6 md:p-8 shadow-[0_1px_3px_rgba(28,25,23,0.04)] transition-colors hover:border-stone-300">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 font-semibold text-blue-900">
            {project.tipoIniciativa || 'Programa público regular'}
          </span>
          <span className="font-medium text-stone-700">
            {isTender ? project.organismoComprador || project.institucionEjecutora : project.institucionEjecutora}
          </span>
          <span aria-hidden="true">·</span>
          <span>{project.territorio}</span>
          {project.periodo ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{project.periodo}</span>
            </>
          ) : null}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
            isActive
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-stone-300 bg-stone-100 text-stone-700'
          }`}
        >
          {isActive ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
          ) : (
            <Archive className="h-3.5 w-3.5 text-stone-600 shrink-0" aria-hidden="true" />
          )}
          <span>{project.estado}</span>
        </span>
      </div>

      <h3 className="mt-3 font-serif text-xl md:text-2xl font-semibold leading-snug text-stone-900 text-balance">
        {project.nombreProyecto}
      </h3>

      <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-stone-200/80 pt-5 sm:grid-cols-3">
        <div>
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
            <Building2 className="h-3.5 w-3.5 text-stone-400 shrink-0" aria-hidden="true" />
            <span>{isTender ? 'Organismo comprador' : 'Institución ejecutora'}</span>
          </dt>
          <dd className="mt-1 text-sm font-medium text-stone-900">
            {isTender ? project.organismoComprador || project.institucionEjecutora : project.institucionEjecutora}
          </dd>
        </div>

        <div>
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
            <MapPin className="h-3.5 w-3.5 text-stone-400 shrink-0" aria-hidden="true" />
            <span>Territorio / Comuna</span>
          </dt>
          <dd className="mt-1 text-sm font-medium text-stone-900">{project.territorio}</dd>
        </div>

        <div>
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
            <Users className="h-3.5 w-3.5 text-stone-400 shrink-0" aria-hidden="true" />
            <span>Población objetivo</span>
          </dt>
          <dd className="mt-1 text-sm font-medium text-stone-900">
            {project.poblacionObjetivo}
          </dd>
        </div>
      </dl>

      <div className="mt-5 border-t border-stone-200/80 pt-5">
        <h4 className="text-sm font-semibold text-stone-900">
          Análisis de impacto comunitario
        </h4>
        <p className="mt-2 text-[15px] leading-relaxed text-stone-700 max-w-4xl">
          {project.analisisImpacto}
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-4 border-t border-stone-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-500">
          {project.fuentes.length > 0 ? (
            <>
              <span className="font-medium text-stone-600">Fuentes consultadas:</span>
              {project.fuentes.map((fuente, i) => (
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
            <span>Programa documentado mediante búsqueda institucional</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(project)}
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
