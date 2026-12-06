import { useEffect, useState } from 'react';
import {
  Archive,
  BookMarked,
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  Landmark,
  Search,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BitacoraItem,
  CommunityProject,
  LegalNorm,
  PublicPolicy,
  ProgramEvaluation,
} from '../types';

interface BitacoraDrawerProps {
  isOpen: boolean;
  items: BitacoraItem[];
  onClose: () => void;
  onRemoveItem: (id: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  onClearAll: () => void;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-CL');
}

function getSearchableItemText(entry: BitacoraItem): string {
  const shared = [entry.queryContext, entry.notaPersonal];

  if (entry.category === 'legal') {
    const norm = entry.data as LegalNorm;
    return [
      ...shared,
      'marco legal',
      norm.nombreNorma,
      norm.tipoNorma,
      norm.anioOPublicacion,
      norm.resumen,
      ...norm.derechosObligaciones,
      norm.sanciones,
      norm.relevanciaComunitaria,
    ].join(' ');
  }

  if (entry.category === 'project') {
    const project = entry.data as CommunityProject;
    return [
      ...shared,
      'proyecto',
      project.nombreProyecto,
      project.tipoIniciativa,
      project.organismoComprador,
      project.institucionEjecutora,
      project.territorio,
      project.estado,
      project.periodo,
      project.poblacionObjetivo,
      project.analisisImpacto,
    ].join(' ');
  }

  if (entry.category === 'evaluation') {
    const evaluation = entry.data as ProgramEvaluation;
    return [
      ...shared,
      'evaluacion',
      evaluation.nombreProyecto,
      evaluation.institucionEvaluadora,
      evaluation.tipoEvaluacion,
      evaluation.anioEvaluacion,
      evaluation.hallazgosPrincipales,
    ].join(' ');
  }

  const policy = entry.data as PublicPolicy;
  return [
    ...shared,
    'politica publica',
    policy.nombrePolitica,
    policy.ministerioResponsable,
    policy.horizonteTemporal,
    ...policy.ejesEstrategicos,
    policy.alcanceTerritorial,
  ].join(' ');
}

export function BitacoraDrawer({
  isOpen,
  items,
  onClose,
  onRemoveItem,
  onUpdateNote,
  onClearAll,
}: BitacoraDrawerProps) {
  const [filter, setFilter] = useState<'all' | 'legal' | 'policy' | 'project' | 'evaluation'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const normalizedSearchQuery = normalizeSearchText(searchQuery.trim());
  const filteredItems = items.filter(
    (item) =>
      (filter === 'all' || item.category === filter) &&
      normalizeSearchText(getSearchableItemText(item)).includes(normalizedSearchQuery),
  );

  const legalCount = items.filter((i) => i.category === 'legal').length;
  const projectCount = items.filter((i) => i.category === 'project').length;
  const policyCount = items.filter((i) => i.category === 'policy').length;
  const evaluationCount = items.filter((i) => i.category === 'evaluation').length;

  const handleCopyMarkdown = async () => {
    const lines: string[] = [
      '# Bitácora de Estudio — Psicología Comunitaria en Chile',
      `Exportado el ${new Date().toLocaleDateString('es-CL')}`,
      '',
    ];

    for (const entry of items) {
      if (entry.category === 'legal') {
        const norm = entry.data as LegalNorm;
        lines.push(`## [Marco Legal] ${norm.nombreNorma}`);
        lines.push(`- **Tipo / Año:** ${norm.tipoNorma} · ${norm.anioOPublicacion}`);
        lines.push(`- **Resumen:** ${norm.resumen}`);
        lines.push(`- **Derechos y obligaciones:** ${norm.derechosObligaciones.join(' | ')}`);
        lines.push(`- **Sanciones:** ${norm.sanciones}`);
      } else if (entry.category === 'project') {
        const project = entry.data as CommunityProject;
        lines.push(`## [Proyecto] ${project.nombreProyecto}`);
        lines.push(
          `- **Tipo:** ${project.tipoIniciativa || 'Programa público regular'} · **Estado:** ${project.estado} · **Organismo comprador / institución:** ${project.organismoComprador || project.institucionEjecutora} · **Territorio:** ${project.territorio}`,
        );
        lines.push(`- **Población objetivo:** ${project.poblacionObjetivo}`);
        lines.push(`- **Impacto comunitario:** ${project.analisisImpacto}`);
      } else if (entry.category === 'evaluation') {
        const evaluation = entry.data as ProgramEvaluation;
        lines.push(`## [Evaluación] ${evaluation.nombreProyecto}`);
        lines.push(`- **Institución / tipo / año:** ${evaluation.institucionEvaluadora} · ${evaluation.tipoEvaluacion} · ${evaluation.anioEvaluacion}`);
        lines.push(`- **Hallazgos principales:** ${evaluation.hallazgosPrincipales}`);
      } else {
        const policy = entry.data as PublicPolicy;
        lines.push(`## [Política Pública] ${policy.nombrePolitica}`);
        lines.push(`- **Ministerio / horizonte:** ${policy.ministerioResponsable} · ${policy.horizonteTemporal}`);
        lines.push(`- **Ejes estratégicos:** ${policy.ejesEstrategicos.join(' | ')}`);
        lines.push(`- **Alcance territorial:** ${policy.alcanceTerritorial}`);
      }
      if (entry.notaPersonal.trim()) {
        lines.push(`- **Nota personal de estudio:** ${entry.notaPersonal.trim()}`);
      }
      lines.push('');
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-stone-950/35 backdrop-blur-[2px] transition-opacity duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bitacora-drawer-title"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-xl flex-col border-l border-stone-200 bg-[#FAF8F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-5">
          <div>
            <h2
              id="bitacora-drawer-title"
              className="font-serif text-xl font-semibold text-stone-900"
            >
              Mi bitácora de estudio
            </h2>
            <p className="mt-0.5 text-xs text-stone-500 tabular-nums">
              {items.length} {items.length === 1 ? 'registro guardado' : 'registros guardados'} ·
              Almacenamiento local
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar bitácora"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 border-b border-stone-200 bg-[#F2EFE9] px-6 py-3">
          {items.length > 0 ? (
            <label className="relative block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar en tus apuntes..."
                aria-label="Buscar en mi bitácora"
                className="h-9 w-full rounded-lg border border-stone-200 bg-white pl-9 pr-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20"
              />
            </label>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-stone-200/70 p-1">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'all'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Todos ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('legal')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'legal'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Marco Legal ({legalCount})
              </button>
              <button
                type="button"
                onClick={() => setFilter('policy')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'policy'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Políticas Públicas ({policyCount})
              </button>
              <button
                type="button"
                onClick={() => setFilter('project')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'project'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Proyectos ({projectCount})
              </button>
              <button
                type="button"
                onClick={() => setFilter('evaluation')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'evaluation'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Evaluaciones ({evaluationCount})
              </button>
            </div>

            {items.length > 0 ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:border-[#1E3A8A] hover:text-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copiar apuntes</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClearAll}
                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-stone-500 hover:text-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Vaciar
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-white/70 px-6 py-14 text-center">
              <BookMarked className="h-8 w-8 text-stone-400" aria-hidden="true" />
              <p className="mt-3 font-serif text-lg font-medium text-stone-900">
                {items.length === 0
                  ? 'Tu bitácora está vacía'
                  : normalizedSearchQuery
                    ? 'No encontramos coincidencias'
                    : 'No hay registros en esta categoría'}
              </p>
              <p className="mt-1.5 max-w-xs text-sm text-stone-600">
                {items.length === 0
                  ? 'Usa el botón «Guardar en mi bitácora» en normas, políticas, proyectos o evaluaciones para armar tu lista de estudio.'
                  : normalizedSearchQuery
                    ? 'Prueba con otros términos o revisa el filtro seleccionado.'
                    : 'Cambia el filtro superior para revisar tus otros apuntes guardados.'}
              </p>
              {normalizedSearchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-4 text-sm font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                >
                  Limpiar búsqueda
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredItems.map((entry) => {
                const isLegal = entry.category === 'legal';
                const isProject = entry.category === 'project';
                const isPolicy = entry.category === 'policy';
                const isEvaluation = entry.category === 'evaluation';
                const legal = isLegal ? (entry.data as LegalNorm) : null;
                const project = isProject ? (entry.data as CommunityProject) : null;
                const policy = isPolicy ? (entry.data as PublicPolicy) : null;
                const evaluation = isEvaluation
                  ? (entry.data as ProgramEvaluation)
                  : null;

                return (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.03)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                        {isLegal ? (
                          <>
                            <Scale className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
                            <span className="font-medium text-stone-700">Marco Legal</span>
                            <span aria-hidden="true">·</span>
                            <span>{legal?.tipoNorma}</span>
                          </>
                        ) : isProject ? (
                          <>
                            <span
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                                project?.estado === 'En ejecución'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-stone-100 text-stone-700 border border-stone-200'
                              }`}
                            >
                              {project?.estado === 'En ejecución' ? (
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <Archive className="h-3 w-3" aria-hidden="true" />
                              )}
                              {project?.estado}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{project?.territorio}</span>
                          </>
                        ) : isPolicy ? (
                          <>
                            <Landmark className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
                            <span className="font-medium text-stone-700">Política Pública</span>
                            <span aria-hidden="true">·</span>
                            <span>{policy?.horizonteTemporal}</span>
                          </>
                        ) : (
                          <>
                            <GraduationCap className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
                            <span className="font-medium text-stone-700">Evaluación</span>
                            <span aria-hidden="true">·</span>
                            <span>{evaluation?.tipoEvaluacion} · {evaluation?.anioEvaluacion}</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(entry.id)}
                        aria-label="Quitar de mi bitácora"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-stone-400 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <h3 className="mt-2 font-serif text-base font-semibold text-stone-900">
                      {isLegal
                        ? legal?.nombreNorma
                        : isProject
                          ? project?.nombreProyecto
                          : isPolicy
                            ? policy?.nombrePolitica
                            : evaluation?.nombreProyecto}
                    </h3>

                    <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                      {isLegal
                        ? legal?.resumen
                        : isProject
                          ? project?.analisisImpacto
                          : isPolicy
                            ? `${policy?.ministerioResponsable}. ${policy?.ejesEstrategicos.join(' · ')} ${policy?.alcanceTerritorial}`
                            : evaluation?.hallazgosPrincipales}
                    </p>

                    <div className="mt-3 border-t border-stone-100 pt-3">
                      <label
                        htmlFor={`note-${entry.id}`}
                        className="block text-xs font-medium text-stone-600"
                      >
                        Nota personal / reflexión de terreno
                      </label>
                      <textarea
                        id={`note-${entry.id}`}
                        rows={2}
                        value={entry.notaPersonal}
                        onChange={(e) => onUpdateNote(entry.id, e.target.value)}
                        placeholder="Anota conexiones teóricas, preguntas para seminario o ideas de intervención..."
                        className="mt-1.5 w-full rounded-lg border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs text-stone-800 placeholder:text-stone-400 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <p className="mt-2 text-[11px] text-stone-400">
                      Búsqueda: «{entry.queryContext}» · Guardado el{' '}
                      {new Date(entry.savedAt).toLocaleDateString('es-CL')}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
