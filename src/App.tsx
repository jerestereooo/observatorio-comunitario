import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  BriefcaseBusiness,
  Compass,
  ExternalLink,
  GraduationCap,
  Landmark,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { BitacoraDrawer } from './components/BitacoraDrawer';
import { Header } from './components/Header';
import { EvaluationCard } from './components/EvaluationCard';
import { LegalCard } from './components/LegalCard';
import { ProjectCard } from './components/ProjectCard';
import { PolicyCard } from './components/PolicyCard';
import { SearchSkeleton } from './components/SearchSkeleton';
import { normalizeSearchSources } from './utils/normalizeSources';
import type {
  BitacoraItem,
  CommunityProject,
  ProgramEvaluation,
  LegalNorm,
  PublicPolicy,
  SearchEvaluationsResponse,
  SearchLegalResponse,
  SearchPoliciesResponse,
  SearchProjectsResponse,
  SearchIntensity,
} from './types';

const STORAGE_KEY = 'observatorio_comunitario_bitacora_v1';
const RECENT_SEARCHES_KEY = 'observatorio_comunitario_recent_searches_v1';
const MAX_RECENT_SEARCHES = 8;
const SEARCH_INTENSITY_LIMITS: Record<SearchIntensity, number | null> = {
  light: 5,
  medium: 10,
  heavy: null,
};

type ActiveTab = 'legal' | 'policies' | 'projects' | 'evaluations';
type ProjectFilter = 'all' | 'En ejecución' | 'Finalizado';

interface NavigationState {
  query: string;
  tab: ActiveTab;
}

function readNavigationState(): NavigationState {
  const params = new URLSearchParams(window.location.search);
  const query = params.get('q')?.trim() ?? '';
  const requestedTab = params.get('tab');
  const tab: ActiveTab =
    requestedTab === 'policies' ||
    requestedTab === 'projects' ||
    requestedTab === 'evaluations'
      ? requestedTab
      : 'legal';

  return { query, tab: query ? tab : 'legal' };
}

function pushNavigationState(query: string, tab: ActiveTab): void {
  const url = new URL(window.location.href);
  if (query) {
    url.searchParams.set('q', query);
    if (tab === 'legal') {
      url.searchParams.delete('tab');
    } else {
      url.searchParams.set('tab', tab);
    }
  } else {
    url.searchParams.delete('q');
    url.searchParams.delete('tab');
  }

  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl !== currentUrl) {
    window.history.pushState(null, '', nextUrl);
  }
}

interface TabFetchState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  page: number;
  pages: Map<number, T>;
  hasMore: boolean;
}

function createTabFetchState<T>(): TabFetchState<T> {
  return { data: null, loading: false, error: null, page: 1, pages: new Map(), hasMore: false };
}

function getTitlesBeforePage<T>(
  pages: Map<number, T>,
  page: number,
  getTitles: (data: T) => string[],
): string[] {
  return Array.from(pages.entries())
    .filter(([cachedPage]) => cachedPage < page)
    .sort(([firstPage], [secondPage]) => firstPage - secondPage)
    .flatMap(([, data]) => getTitles(data));
}

function getEvaluationId(evaluation: ProgramEvaluation): string {
  const slug = `${evaluation.nombreProyecto}-${evaluation.anioEvaluacion}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `evaluation-${slug || 'item'}`;
}

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    return parsed
      .filter((term): term is string => typeof term === 'string')
      .map((term) => term.trim())
      .filter((term) => {
        const key = term.toLocaleLowerCase();
        if (!term || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function loadSearchIntensity(): SearchIntensity {
  try {
    const saved = localStorage.getItem('observatorio_comunitario_search_intensity_v1');
    return saved === 'light' || saved === 'heavy' || saved === 'medium' ? saved : 'medium';
  } catch {
    return 'medium';
  }
}

function canLoadMoreResults<T extends { items: unknown[] }>(
  data: T,
  pages: Map<number, T>,
  intensity: SearchIntensity,
): boolean {
  const maximum = SEARCH_INTENSITY_LIMITS[intensity];
  if (maximum === null) return data.items.length > 0;
  const loadedCount = Array.from(pages.values()).reduce((total, page) => total + page.items.length, 0);
  return data.items.length > 0 && loadedCount < maximum;
}

interface GroqUsageSnapshot {
  provider: string;
  period: string;
  limitTokens: number | null;
  remainingTokens: number | null;
  resetsAt: number | null;
}

export default function App() {
  const [initialNavigation] = useState(readNavigationState);
  const [queryInput, setQueryInput] = useState(initialNavigation.query);
  const [activeQuery, setActiveQuery] = useState(initialNavigation.query);
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches);
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialNavigation.tab);
  const [pendingNavigation, setPendingNavigation] = useState<NavigationState | null>(null);
  const [searchIntensity, setSearchIntensity] = useState<SearchIntensity>(loadSearchIntensity);
  const [groqUsage, setGroqUsage] = useState<GroqUsageSnapshot | null>(null);
  const [groqUsageError, setGroqUsageError] = useState<string | null>(null);
  const [projectStatusFilter, setProjectStatusFilter] = useState<ProjectFilter>('all');
  const [heroImageError, setHeroImageError] = useState(false);

  const [legalState, setLegalState] = useState<TabFetchState<SearchLegalResponse>>(createTabFetchState);
  const [projectsState, setProjectsState] = useState<TabFetchState<SearchProjectsResponse>>(createTabFetchState);
  const [policiesState, setPoliciesState] = useState<TabFetchState<SearchPoliciesResponse>>(createTabFetchState);
  const [evaluationsState, setEvaluationsState] = useState<TabFetchState<SearchEvaluationsResponse>>(createTabFetchState);

  const [bitacora, setBitacora] = useState<BitacoraItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [isBitacoraOpen, setIsBitacoraOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const guideSectionRef = useRef<HTMLElement>(null);
  const requestCounterRef = useRef(0);
  const searchIntensityRef = useRef(searchIntensity);

  const refreshGroqUsage = useCallback(async () => {
    try {
      const response = await fetch('/api/usage');
      if (!response.ok) throw new Error('No fue posible consultar el límite de Groq.');
      const payload = (await response.json()) as GroqUsageSnapshot;
      setGroqUsage(payload);
      setGroqUsageError(null);
    } catch {
      setGroqUsageError('No se pudo actualizar el límite de tokens de Groq.');
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bitacora));
    } catch {
      // Ignore storage quota errors
    }
  }, [bitacora]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentSearches]);

  useEffect(() => {
    try {
      localStorage.setItem('observatorio_comunitario_search_intensity_v1', searchIntensity);
    } catch {
      // The selected intensity remains active for this session.
    }
  }, [searchIntensity]);

  useEffect(() => {
    void refreshGroqUsage();
    const intervalId = window.setInterval(() => void refreshGroqUsage(), 15_000);
    return () => window.clearInterval(intervalId);
  }, [refreshGroqUsage]);

  const savedIds = new Set(bitacora.map((item) => item.id));

  const fetchLegal = async (term: string, requestId: number, page = 1, excludeTitles: string[] = []) => {
    setLegalState((previous) => ({ ...previous, data: null, loading: true, error: null, page }));
    try {
      const res = await fetch('/api/search/legal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: term, page, excludeTitles, intensity: searchIntensityRef.current }),
      });
      void refreshGroqUsage();
      const payload = await res.json();
      if (requestId !== requestCounterRef.current) return;

      if (!res.ok) {
        setLegalState((previous) => ({
          ...previous,
          data: null,
          loading: false,
          error: payload?.error || 'No fue posible consultar el marco legal en este momento.',
        }));
        return;
      }
      const data = normalizeSearchSources(
        payload as SearchLegalResponse,
        `https://www.bcn.cl/leychile/consulta/listaresultadosavanzada?stringBusqueda=${encodeURIComponent(term)}`,
      );
      setLegalState((previous) => {
        const pages = new Map(previous.pages);
        pages.set(page, data);
        return {
          data,
          loading: false,
          error: null,
          page,
          pages,
          hasMore: canLoadMoreResults(data, pages, searchIntensityRef.current),
        };
      });
    } catch {
      if (requestId !== requestCounterRef.current) return;
      setLegalState((previous) => ({
        ...previous,
        data: null,
        loading: false,
        error: 'Error de conexión al consultar el marco legal chileno.',
      }));
    }
  };

  const fetchProjects = async (term: string, requestId: number, page = 1, excludeTitles: string[] = []) => {
    setProjectsState((previous) => ({ ...previous, data: null, loading: true, error: null, page }));
    try {
      const res = await fetch('/api/search/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: term, page, excludeTitles, intensity: searchIntensityRef.current }),
      });
      void refreshGroqUsage();
      const payload = await res.json();
      if (requestId !== requestCounterRef.current) return;

      if (!res.ok) {
        setProjectsState((previous) => ({
          ...previous,
          data: null,
          loading: false,
          error:
            payload?.error ||
            'No fue posible consultar los proyectos comunitarios en este momento.',
        }));
        return;
      }
      const data = normalizeSearchSources(
        payload as SearchProjectsResponse,
        `https://datos.gob.cl/dataset?q=${encodeURIComponent(term)}`,
      );
      setProjectsState((previous) => {
        const pages = new Map(previous.pages);
        pages.set(page, data);
        return {
          data,
          loading: false,
          error: null,
          page,
          pages,
          hasMore: canLoadMoreResults(data, pages, searchIntensityRef.current),
        };
      });
    } catch {
      if (requestId !== requestCounterRef.current) return;
      setProjectsState((previous) => ({
        ...previous,
        data: null,
        loading: false,
        error: 'Error de conexión al consultar programas e intervenciones en Chile.',
      }));
    }
  };

  const fetchPolicies = async (term: string, requestId: number, page = 1, excludeTitles: string[] = []) => {
    setPoliciesState((previous) => ({ ...previous, data: null, loading: true, error: null, page }));
    try {
      const res = await fetch('/api/search/policies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: term, page, excludeTitles, intensity: searchIntensityRef.current }),
      });
      void refreshGroqUsage();
      const payload = await res.json();
      if (requestId !== requestCounterRef.current) return;

      if (!res.ok) {
        setPoliciesState((previous) => ({
          ...previous,
          data: null,
          loading: false,
          error: payload?.error || 'No fue posible consultar las políticas públicas en este momento.',
        }));
        return;
      }
      const data = normalizeSearchSources(
        payload as SearchPoliciesResponse,
        'https://www.gob.cl/',
      );
      setPoliciesState((previous) => {
        const pages = new Map(previous.pages);
        pages.set(page, data);
        return {
          data,
          loading: false,
          error: null,
          page,
          pages,
          hasMore: canLoadMoreResults(data, pages, searchIntensityRef.current),
        };
      });
    } catch {
      if (requestId !== requestCounterRef.current) return;
      setPoliciesState((previous) => ({
        ...previous,
        data: null,
        loading: false,
        error: 'Error de conexión al consultar políticas públicas de Chile.',
      }));
    }
  };

  const fetchEvaluations = async (term: string, requestId: number, page = 1, excludeTitles: string[] = []) => {
    setEvaluationsState((previous) => ({ ...previous, data: null, loading: true, error: null, page }));
    try {
      const res = await fetch('/api/search/evaluations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: term, page, excludeTitles, intensity: searchIntensityRef.current }),
      });
      void refreshGroqUsage();
      const payload = await res.json();
      if (requestId !== requestCounterRef.current) return;

      if (!res.ok) {
        setEvaluationsState((previous) => ({
          ...previous,
          data: null,
          loading: false,
          error: payload?.error || 'No fue posible consultar las evaluaciones en este momento.',
        }));
        return;
      }
      const data = normalizeSearchSources(
        payload as SearchEvaluationsResponse,
        'https://www.dipres.gob.cl/',
      );
      setEvaluationsState((previous) => {
        const pages = new Map(previous.pages);
        pages.set(page, data);
        return {
          data,
          loading: false,
          error: null,
          page,
          pages,
          hasMore: canLoadMoreResults(data, pages, searchIntensityRef.current),
        };
      });
    } catch {
      if (requestId !== requestCounterRef.current) return;
      setEvaluationsState((previous) => ({
        ...previous,
        data: null,
        loading: false,
        error: 'Error de conexión al consultar evaluaciones de programas públicos.',
      }));
    }
  };

  const handleIntensityChange = (intensity: SearchIntensity) => {
    if (intensity === searchIntensity) return;
    searchIntensityRef.current = intensity;
    setSearchIntensity(intensity);
    if (!activeQuery) return;

    requestCounterRef.current += 1;
    const requestId = requestCounterRef.current;
    setLegalState(createTabFetchState());
    setProjectsState(createTabFetchState());
    setPoliciesState(createTabFetchState());
    setEvaluationsState(createTabFetchState());

    if (activeTab === 'legal') {
      void fetchLegal(activeQuery, requestId);
    } else if (activeTab === 'policies') {
      void fetchPolicies(activeQuery, requestId);
    } else if (activeTab === 'projects') {
      void fetchProjects(activeQuery, requestId);
    } else {
      void fetchEvaluations(activeQuery, requestId);
    }
  };

  const runSearch = async (rawTerm: string) => {
    const trimmed = rawTerm.trim();
    if (!trimmed) {
      searchInputRef.current?.focus();
      return;
    }

    requestCounterRef.current += 1;
    const currentId = requestCounterRef.current;

    pushNavigationState(trimmed, activeTab);
    setQueryInput(trimmed);
    setActiveQuery(trimmed);
    setRecentSearches((previous) => [
      trimmed,
      ...previous.filter((term) => term.toLocaleLowerCase() !== trimmed.toLocaleLowerCase()),
    ].slice(0, MAX_RECENT_SEARCHES));
    setProjectStatusFilter('all');

    setLegalState(createTabFetchState());
    setProjectsState(createTabFetchState());
    setPoliciesState(createTabFetchState());
    setEvaluationsState(createTabFetchState());

    if (activeTab === 'legal') {
      await fetchLegal(trimmed, currentId);
    } else if (activeTab === 'policies') {
      await fetchPolicies(trimmed, currentId);
    } else if (activeTab === 'projects') {
      await fetchProjects(trimmed, currentId);
    } else {
      await fetchEvaluations(trimmed, currentId);
    }
  };

  const handleTabChange = (tab: ActiveTab, recordHistory = true) => {
    if (recordHistory && activeQuery && tab !== activeTab) {
      pushNavigationState(activeQuery, tab);
    }
    setActiveTab(tab);
    if (!activeQuery) return;

    if (tab === 'legal' && !legalState.data && !legalState.loading && !legalState.error) {
      void fetchLegal(activeQuery, requestCounterRef.current);
    } else if (
      tab === 'policies' &&
      !policiesState.data &&
      !policiesState.loading &&
      !policiesState.error
    ) {
      void fetchPolicies(activeQuery, requestCounterRef.current);
    } else if (
      tab === 'projects' &&
      !projectsState.data &&
      !projectsState.loading &&
      !projectsState.error
    ) {
      void fetchProjects(activeQuery, requestCounterRef.current);
    } else if (
      tab === 'evaluations' &&
      !evaluationsState.data &&
      !evaluationsState.loading &&
      !evaluationsState.error
    ) {
      void fetchEvaluations(activeQuery, requestCounterRef.current);
    }
  };

  const handlePageChange = (page: number) => {
    if (activeTab === 'legal') {
      if (legalState.loading || page === legalState.page || page > legalState.page + 1) return;
      if (page === legalState.page + 1 && !legalState.hasMore) return;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const cached = legalState.pages.get(page);
      if (cached) {
        setLegalState((previous) => ({
          ...previous,
          data: cached,
          loading: false,
          error: null,
          page,
          hasMore: canLoadMoreResults(cached, previous.pages, searchIntensityRef.current),
        }));
      } else {
        void fetchLegal(
          activeQuery,
          requestCounterRef.current,
          page,
          getTitlesBeforePage(legalState.pages, page, (data) => data.items.map((item) => item.nombreNorma)),
        );
      }
    } else if (activeTab === 'policies') {
      if (policiesState.loading || page === policiesState.page || page > policiesState.page + 1) return;
      if (page === policiesState.page + 1 && !policiesState.hasMore) return;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const cached = policiesState.pages.get(page);
      if (cached) {
        setPoliciesState((previous) => ({
          ...previous,
          data: cached,
          loading: false,
          error: null,
          page,
          hasMore: canLoadMoreResults(cached, previous.pages, searchIntensityRef.current),
        }));
      } else {
        void fetchPolicies(
          activeQuery,
          requestCounterRef.current,
          page,
          getTitlesBeforePage(policiesState.pages, page, (data) => data.items.map((item) => item.nombrePolitica)),
        );
      }
    } else if (activeTab === 'projects') {
      if (projectsState.loading || page === projectsState.page || page > projectsState.page + 1) return;
      if (page === projectsState.page + 1 && !projectsState.hasMore) return;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const cached = projectsState.pages.get(page);
      if (cached) {
        setProjectsState((previous) => ({
          ...previous,
          data: cached,
          loading: false,
          error: null,
          page,
          hasMore: canLoadMoreResults(cached, previous.pages, searchIntensityRef.current),
        }));
      } else {
        void fetchProjects(
          activeQuery,
          requestCounterRef.current,
          page,
          getTitlesBeforePage(projectsState.pages, page, (data) => data.items.map((item) => item.nombreProyecto)),
        );
      }
    } else {
      if (evaluationsState.loading || page === evaluationsState.page || page > evaluationsState.page + 1) return;
      if (page === evaluationsState.page + 1 && !evaluationsState.hasMore) return;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const cached = evaluationsState.pages.get(page);
      if (cached) {
        setEvaluationsState((previous) => ({
          ...previous,
          data: cached,
          loading: false,
          error: null,
          page,
          hasMore: canLoadMoreResults(cached, previous.pages, searchIntensityRef.current),
        }));
      } else {
        void fetchEvaluations(
          activeQuery,
          requestCounterRef.current,
          page,
          getTitlesBeforePage(evaluationsState.pages, page, (data) => data.items.map((item) => item.nombreProyecto)),
        );
      }
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(queryInput);
  };

  const handleToggleLegalSave = (norm: LegalNorm) => {
    setBitacora((prev) => {
      if (prev.some((entry) => entry.id === norm.id)) {
        return prev.filter((entry) => entry.id !== norm.id);
      }
      const next: BitacoraItem = {
        id: norm.id,
        category: 'legal',
        queryContext: activeQuery || norm.nombreNorma,
        savedAt: new Date().toISOString(),
        notaPersonal: '',
        data: norm,
      };
      return [next, ...prev];
    });
  };

  const handleToggleProjectSave = (project: CommunityProject) => {
    setBitacora((prev) => {
      if (prev.some((entry) => entry.id === project.id)) {
        return prev.filter((entry) => entry.id !== project.id);
      }
      const next: BitacoraItem = {
        id: project.id,
        category: 'project',
        queryContext: activeQuery || project.nombreProyecto,
        savedAt: new Date().toISOString(),
        notaPersonal: '',
        data: project,
      };
      return [next, ...prev];
    });
  };

  const handleTogglePolicySave = (policy: PublicPolicy) => {
    setBitacora((prev) => {
      if (prev.some((entry) => entry.id === policy.id)) {
        return prev.filter((entry) => entry.id !== policy.id);
      }
      const next: BitacoraItem = {
        id: policy.id,
        category: 'policy',
        queryContext: activeQuery || policy.nombrePolitica,
        savedAt: new Date().toISOString(),
        notaPersonal: '',
        data: policy,
      };
      return [next, ...prev];
    });
  };

  const handleToggleEvaluationSave = (evaluation: ProgramEvaluation) => {
    const id = getEvaluationId(evaluation);
    setBitacora((prev) => {
      if (prev.some((entry) => entry.id === id)) {
        return prev.filter((entry) => entry.id !== id);
      }
      const next: BitacoraItem = {
        id,
        category: 'evaluation',
        queryContext: activeQuery || evaluation.nombreProyecto,
        savedAt: new Date().toISOString(),
        notaPersonal: '',
        data: evaluation,
      };
      return [next, ...prev];
    });
  };

  const handleUpdateNote = (id: string, note: string) => {
    setBitacora((prev) =>
      prev.map((item) => (item.id === id ? { ...item, notaPersonal: note } : item)),
    );
  };

  const handleRemoveBitacoraItem = (id: string) => {
    setBitacora((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearBitacora = () => {
    setBitacora([]);
  };

  const handleRemoveRecentSearch = (term: string) => {
    setRecentSearches((previous) =>
      previous.filter((recent) => recent.toLocaleLowerCase() !== term.toLocaleLowerCase()),
    );
  };

  const handleClearRecentSearches = () => {
    setRecentSearches([]);
  };

  const handleGoHome = () => {
    pushNavigationState('', 'legal');
    requestCounterRef.current += 1;
    setQueryInput('');
    setActiveQuery('');
    setActiveTab('legal');
    setProjectStatusFilter('all');
    setLegalState(createTabFetchState());
    setProjectsState(createTabFetchState());
    setPoliciesState(createTabFetchState());
    setEvaluationsState(createTabFetchState());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handlePopState = () => setPendingNavigation(readNavigationState());
    window.addEventListener('popstate', handlePopState);
    if (initialNavigation.query) {
      setPendingNavigation(initialNavigation);
    }
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!pendingNavigation) return;

    const { query, tab } = pendingNavigation;
    setQueryInput(query);
    setActiveTab(tab);

    if (query === activeQuery) {
      if (query) handleTabChange(tab, false);
      return;
    }

    requestCounterRef.current += 1;
    const requestId = requestCounterRef.current;
    setActiveQuery(query);
    setProjectStatusFilter('all');
    setLegalState(createTabFetchState());
    setProjectsState(createTabFetchState());
    setPoliciesState(createTabFetchState());
    setEvaluationsState(createTabFetchState());

    if (query && tab === 'legal') {
      void fetchLegal(query, requestId);
    } else if (query && tab === 'policies') {
      void fetchPolicies(query, requestId);
    } else if (query && tab === 'projects') {
      void fetchProjects(query, requestId);
    } else if (query) {
      void fetchEvaluations(query, requestId);
    }
  }, [pendingNavigation]);

  const handleScrollToGuide = () => {
    guideSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const hasSearched = activeQuery.length > 0;
  const legalItems = legalState.data?.items ?? [];
  const projectItems = projectsState.data?.items ?? [];
  const policyItems = policiesState.data?.items ?? [];
  const evaluationItems = evaluationsState.data?.items ?? [];
  const filteredProjects = projectItems.filter((item) =>
    projectStatusFilter === 'all' ? true : item.estado === projectStatusFilter,
  );
  const activeGroundingSources = activeTab === 'legal'
    ? legalState.data?.groundingSources ?? []
    : activeTab === 'policies'
      ? policiesState.data?.groundingSources ?? []
      : activeTab === 'projects'
        ? projectsState.data?.groundingSources ?? []
        : evaluationsState.data?.groundingSources ?? [];
  const activePageState = activeTab === 'legal'
    ? legalState
    : activeTab === 'policies'
        ? policiesState
        : activeTab === 'projects'
          ? projectsState
          : evaluationsState;
  const availablePages = Array.from(
    new Set([...activePageState.pages.keys(), activePageState.page]),
  ).sort((firstPage, secondPage) => firstPage - secondPage);

  const renderRecentSearches = () =>
    recentSearches.length > 0 ? (
      <div className="mt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-stone-500">Tus últimas búsquedas:</p>
          <button
            type="button"
            onClick={handleClearRecentSearches}
            className="cursor-pointer text-xs text-stone-500 underline-offset-2 hover:text-red-700 hover:underline"
          >
            Borrar historial
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {recentSearches.map((term) => (
            <span
              key={term.toLocaleLowerCase()}
              className="inline-flex min-h-[36px] items-center overflow-hidden rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-700"
            >
              <button
                type="button"
                onClick={() => runSearch(term)}
                className="cursor-pointer px-3 py-2 hover:text-[#1E3A8A]"
              >
                {term}
              </button>
              <button
                type="button"
                onClick={() => handleRemoveRecentSearch(term)}
                aria-label={`Eliminar búsqueda ${term}`}
                title={`Eliminar búsqueda ${term}`}
                className="inline-flex h-9 w-8 cursor-pointer items-center justify-center border-l border-stone-200 text-stone-400 hover:bg-red-50 hover:text-red-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      </div>
    ) : null;

  const usageRemaining = groqUsage?.remainingTokens;
  const usageLimit = groqUsage?.limitTokens;
  const usageHasRateData =
    usageRemaining !== null &&
    usageRemaining !== undefined &&
    usageLimit !== null &&
    usageLimit !== undefined;
  const usagePercent = usageHasRateData
    ? Math.max(0, Math.min(100, (usageRemaining / usageLimit) * 100))
    : 0;
  const renderGroqUsage = () => (
    <div className="mt-3 flex max-w-xl items-center gap-3 rounded-lg border border-stone-200/80 bg-white/70 px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[11px] font-medium text-stone-600">Límite de tokens de Groq · por minuto</p>
          <p className="shrink-0 font-mono text-[11px] font-medium tabular-nums text-stone-700">
            {usageHasRateData
              ? `${usageRemaining.toLocaleString('es-CL')} / ${usageLimit.toLocaleString('es-CL')} disponibles`
              : groqUsageError || 'Disponibilidad tras la primera búsqueda'}
          </p>
        </div>
        <div
          className="mt-1.5 h-1 overflow-hidden rounded-full bg-stone-200"
          role="progressbar"
          aria-label="Disponibilidad del límite de tokens de Groq"
          aria-valuemin={0}
          aria-valuemax={usageHasRateData ? usageLimit : 100}
          aria-valuenow={usageHasRateData ? usageRemaining : undefined}
          aria-valuetext={
            usageHasRateData
              ? `${usageRemaining} de ${usageLimit} tokens disponibles por minuto`
              : 'El límite existe; la disponibilidad se muestra tras la primera búsqueda'
          }
        >
          <div
            className="h-full rounded-full bg-[#1E3A8A] transition-[width] duration-300"
            style={{ width: `${usagePercent}%` }}
          />
        </div>
      </div>
    </div>
  );

  const renderIntensitySelector = () => (
    <fieldset className="mt-4">
      <legend className="mb-2 text-xs font-semibold text-stone-600">Intensidad de búsqueda</legend>
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-stone-200 bg-[#F2EFE9] p-1">
        {([
          { value: 'light', label: 'Ligera', detail: '5 resultados' },
          { value: 'medium', label: 'Media', detail: '10 resultados' },
          { value: 'heavy', label: 'Pesada', detail: 'Sin límite' },
        ] as const).map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={searchIntensity === option.value}
            onClick={() => handleIntensityChange(option.value)}
            className={`min-w-[7.5rem] rounded-lg px-3 py-2 text-left transition-colors ${
              searchIntensity === option.value
                ? 'bg-white text-[#1E3A8A] shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <span className="block text-xs font-semibold">{option.label}</span>
            <span className="mt-0.5 block text-[10px]">{option.detail}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-stone-900">
      <Header
        bitacoraCount={bitacora.length}
        onOpenBitacora={() => setIsBitacoraOpen(true)}
        onGoHome={handleGoHome}
        onScrollToGuide={handleScrollToGuide}
      />

      <main className="flex-1">
        <section id="inicio" className="border-b border-stone-200 bg-[#FAF8F5]">
          <div className="mx-auto max-w-6xl px-6 py-10 lg:px-10 lg:py-14">
            {!hasSearched ? (
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
                <div className="flex flex-col justify-center lg:col-span-7">
                  <p className="text-xs font-medium tracking-wide text-stone-500">
                    Psicología Comunitaria
                  </p>

                  <h1 className="mt-3 font-serif text-3xl font-semibold leading-[1.15] tracking-tight text-stone-900 sm:text-4xl lg:text-[2.75rem] text-balance">
                    Marco legal e intervenciones territoriales en Chile
                  </h1>

                  <p className="mt-4 max-w-2xl text-base leading-relaxed text-stone-600">
                    Ingresa una temática psicosocial o un territorio para explorar la legislación
                    chilena vigente, proyectos públicos y evaluaciones de impacto comunitario.
                  </p>

                  <form
                    onSubmit={handleFormSubmit}
                    role="search"
                    className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-stretch"
                  >
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400"
                        aria-hidden="true"
                      />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={queryInput}
                        onChange={(e) => setQueryInput(e.target.value)}
                        placeholder="Trasfondo público de palabras clave o lugares"
                        aria-label="Buscar tema o territorio en Chile"
                        className="h-12 w-full rounded-xl border border-stone-300 bg-white pl-12 pr-4 text-[15px] text-stone-900 placeholder:text-stone-400 shadow-[0_1px_2px_rgba(28,25,23,0.04)] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-6 text-sm font-semibold text-white hover:bg-[#172D6E] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2"
                    >
                      <span>Investigar</span>
                    </button>
                  </form>

                  {renderIntensitySelector()}
                  {renderGroqUsage()}
                  {renderRecentSearches()}
                </div>

                <div className="lg:col-span-5 flex flex-col">
                  <figure className="flex h-full flex-col">
                    <div className="relative flex-1 min-h-[240px] overflow-hidden rounded-xl border border-stone-200 bg-[#F2EFE9]">
                      {!heroImageError ? (
                        <img
                          src="/src/assets/images/observatorio_territorial_chile_1796449740930.jpg"
                          alt="Ilustración editorial de un centro comunitario chileno con cuadernos de campo y la cordillera de los Andes"
                          referrerPolicy="no-referrer"
                          onError={() => setHeroImageError(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F2EFE9] to-[#E7E1D6] p-8 text-center">
                          <Compass className="h-10 w-10 text-[#1E3A8A]/70" aria-hidden="true" />
                          <p className="mt-3 font-serif text-lg font-medium text-stone-800">
                            Archivo Territorial Chileno
                          </p>
                          <p className="mt-1 text-xs text-stone-600">
                            Normativa pública y trabajo comunitario situado
                          </p>
                        </div>
                      )}
                    </div>
                    <figcaption className="mt-2.5 text-xs text-stone-500 italic font-serif">
                      Observatorio documental de políticas sociales, legislación vigente y acción
                      comunitaria en Chile.
                    </figcaption>
                  </figure>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                  <div>
                    <p className="text-xs font-medium text-stone-500">
                      Resultados fundamentados para
                    </p>
                    <h1 className="mt-1 font-serif text-2xl font-semibold text-stone-900 sm:text-3xl text-balance">
                      «{activeQuery}»
                    </h1>
                  </div>

                  <form
                    onSubmit={handleFormSubmit}
                    role="search"
                    className="flex w-full max-w-xl flex-col gap-2.5 sm:flex-row"
                  >
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                        aria-hidden="true"
                      />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={queryInput}
                        onChange={(e) => setQueryInput(e.target.value)}
                        placeholder="Trasfondo público de palabras clave o lugares"
                        aria-label="Buscar otro tema o territorio en Chile"
                        className="h-11 w-full rounded-lg border border-stone-300 bg-white pl-10 pr-4 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex h-11 items-center justify-center rounded-lg bg-[#1E3A8A] px-5 text-sm font-semibold text-white hover:bg-[#172D6E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Buscar
                    </button>
                  </form>
                </div>

                {renderIntensitySelector()}
                {renderGroqUsage()}
                {renderRecentSearches()}
              </div>
            )}
          </div>
        </section>

        {hasSearched ? (
          <section id="resultados-panel" className="mx-auto max-w-6xl px-6 py-8 lg:px-10">
            <div className="flex flex-col gap-4 border-b border-stone-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="tablist"
                aria-label="Categorías de resultados"
                className="inline-flex rounded-xl border border-stone-200 bg-[#F2EFE9] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'legal'}
                  onClick={() => handleTabChange('legal')}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                    activeTab === 'legal'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Marco Legal</span>
                  {legalState.loading ? (
                    <span className="font-mono text-xs tabular-nums text-stone-500">…</span>
                  ) : legalState.data ? (
                    <span className="font-mono text-xs tabular-nums text-stone-500">
                      ({legalItems.length})
                    </span>
                  ) : null}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'policies'}
                  onClick={() => handleTabChange('policies')}
                  className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                    activeTab === 'policies'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Landmark className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Políticas Públicas</span>
                  {policiesState.loading ? (
                    <span className="font-mono text-xs tabular-nums text-stone-500">…</span>
                  ) : policiesState.data ? (
                    <span className="font-mono text-xs tabular-nums text-stone-500">
                      ({policyItems.length})
                    </span>
                  ) : null}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'projects'}
                  onClick={() => handleTabChange('projects')}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                    activeTab === 'projects'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <BriefcaseBusiness className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Proyectos</span>
                  {projectsState.loading ? (
                    <span className="font-mono text-xs tabular-nums text-stone-500">…</span>
                  ) : projectsState.data ? (
                    <span className="font-mono text-xs tabular-nums text-stone-500">
                      ({projectItems.length})
                    </span>
                  ) : null}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'evaluations'}
                  onClick={() => handleTabChange('evaluations')}
                  className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                    activeTab === 'evaluations'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Evaluaciones</span>
                  {evaluationsState.loading ? (
                    <span className="font-mono text-xs tabular-nums text-stone-500">…</span>
                  ) : evaluationsState.data ? (
                    <span className="font-mono text-xs tabular-nums text-stone-500">
                      ({evaluationItems.length})
                    </span>
                  ) : null}
                </button>
              </div>

              {activeTab === 'projects' && projectItems.length > 0 ? (
                <div
                  aria-label="Filtrar proyectos por estado"
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white p-1 self-start sm:self-auto"
                >
                  {(['all', 'En ejecución', 'Finalizado'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setProjectStatusFilter(status)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        projectStatusFilter === status
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      {status === 'all' ? 'Todos' : status}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="mt-6" role="tabpanel">
              {activeTab === 'legal' ? (
                legalState.loading ? (
                  <SearchSkeleton />
                ) : legalState.error ? (
                  <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                    <AlertCircle className="mx-auto h-8 w-8 text-red-700" aria-hidden="true" />
                    <h2 className="mt-3 font-serif text-lg font-semibold text-stone-900">
                      No pudimos completar la búsqueda legal
                    </h2>
                    <p className="mt-1.5 text-sm text-stone-600 max-w-md mx-auto">
                      {legalState.error}
                    </p>
                    <button
                      type="button"
                      onClick={() => fetchLegal(
                        activeQuery,
                        requestCounterRef.current,
                        legalState.page,
                        getTitlesBeforePage(legalState.pages, legalState.page, (data) => data.items.map((item) => item.nombreNorma)),
                      )}
                      className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#172D6E] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Reintentar búsqueda</span>
                    </button>
                  </div>
                ) : legalItems.length === 0 ? (
                  <div className="rounded-xl border border-stone-200 bg-white p-10 text-center">
                    <Scale className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
                    <h2 className="mt-3 font-serif text-lg font-semibold text-stone-900">
                      Sin normativa específica encontrada
                    </h2>
                    <p className="mt-1.5 text-sm text-stone-600 max-w-md mx-auto">
                      Prueba con un término jurídico o temático más amplio, como «salud mental»,
                      «migración» o «participación ciudadana».
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {legalItems.map((norm) => (
                      <LegalCard
                        key={norm.id}
                        norm={norm}
                        isSaved={savedIds.has(norm.id)}
                        onToggleSave={handleToggleLegalSave}
                      />
                    ))}
                  </div>
                )
              ) : activeTab === 'policies' ? (
                policiesState.loading ? (
                  <SearchSkeleton />
                ) : policiesState.error ? (
                  <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                    <AlertCircle className="mx-auto h-8 w-8 text-red-700" aria-hidden="true" />
                    <h2 className="mt-3 font-serif text-lg font-semibold text-stone-900">
                      No pudimos consultar políticas públicas
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600">
                      {policiesState.error}
                    </p>
                    <button
                      type="button"
                      onClick={() => fetchPolicies(
                        activeQuery,
                        requestCounterRef.current,
                        policiesState.page,
                        getTitlesBeforePage(policiesState.pages, policiesState.page, (data) => data.items.map((item) => item.nombrePolitica)),
                      )}
                      className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172D6E]"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Reintentar búsqueda</span>
                    </button>
                  </div>
                ) : policyItems.length === 0 ? (
                  <div className="rounded-xl border border-stone-200 bg-white p-10 text-center">
                    <Landmark className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
                    <h2 className="mt-3 font-serif text-lg font-semibold text-stone-900">
                      Sin políticas públicas específicas encontradas
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600">
                      Prueba con el nombre de una política nacional, estrategia ministerial o plan vigente en Chile.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {policyItems.map((policy) => (
                      <PolicyCard
                        key={policy.id}
                        policy={policy}
                        isSaved={savedIds.has(policy.id)}
                        onToggleSave={handleTogglePolicySave}
                      />
                    ))}
                  </div>
                )
              ) : activeTab === 'projects' ? (
                projectsState.loading ? (
                  <SearchSkeleton />
                ) : projectsState.error ? (
                  <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                    <AlertCircle className="mx-auto h-8 w-8 text-red-700" aria-hidden="true" />
                    <h2 className="mt-3 font-serif text-lg font-semibold text-stone-900">
                      No pudimos consultar proyectos
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600">
                      {projectsState.error}
                    </p>
                    <button
                      type="button"
                      onClick={() => fetchProjects(
                        activeQuery,
                        requestCounterRef.current,
                        projectsState.page,
                        getTitlesBeforePage(projectsState.pages, projectsState.page, (data) => data.items.map((item) => item.nombreProyecto)),
                      )}
                      className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172D6E]"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Reintentar búsqueda</span>
                    </button>
                  </div>
                ) : filteredProjects.length === 0 ? (
                  <div className="rounded-xl border border-stone-200 bg-white p-10 text-center">
                    <BriefcaseBusiness className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
                    <h2 className="mt-3 font-serif text-lg font-semibold text-stone-900">
                      {projectItems.length === 0
                        ? 'Sin programas o proyectos registrados para esta búsqueda'
                        : `No hay proyectos con estado «${projectStatusFilter}»`}
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600">
                      {projectItems.length === 0
                        ? 'Intenta buscar por una comuna, región o política pública chilena específica.'
                        : 'Selecciona «Todos» en el filtro superior para ver todas las intervenciones encontradas.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {filteredProjects.map((project) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        isSaved={savedIds.has(project.id)}
                        onToggleSave={handleToggleProjectSave}
                      />
                    ))}
                  </div>
                )
              ) : evaluationsState.loading ? (
                <SearchSkeleton />
              ) : evaluationsState.error ? (
                <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                  <AlertCircle className="mx-auto h-8 w-8 text-red-700" aria-hidden="true" />
                  <h2 className="mt-3 font-serif text-lg font-semibold text-stone-900">
                    No pudimos consultar evaluaciones
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600">
                    {evaluationsState.error}
                  </p>
                  <button
                    type="button"
                    onClick={() => fetchEvaluations(
                      activeQuery,
                      requestCounterRef.current,
                      evaluationsState.page,
                      getTitlesBeforePage(evaluationsState.pages, evaluationsState.page, (data) => data.items.map((item) => item.nombreProyecto)),
                    )}
                    className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172D6E]"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Reintentar búsqueda</span>
                  </button>
                </div>
              ) : evaluationItems.length === 0 ? (
                <div className="rounded-xl border border-stone-200 bg-white p-10 text-center">
                  <GraduationCap className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
                  <h2 className="mt-3 font-serif text-lg font-semibold text-stone-900">
                    Sin evaluaciones específicas encontradas
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600">
                    Prueba con el nombre oficial de un programa, una política pública o una temática social.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {evaluationItems.map((evaluation) => (
                    <EvaluationCard
                      key={getEvaluationId(evaluation)}
                      evaluation={evaluation}
                      isSaved={savedIds.has(getEvaluationId(evaluation))}
                      onToggleSave={handleToggleEvaluationSave}
                    />
                  ))}
                </div>
              )}

              {activePageState.pages.size > 0 ? (
                <nav
                  aria-label="Paginación de resultados"
                  className="mt-8 flex flex-wrap items-center justify-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => handlePageChange(activePageState.page - 1)}
                    disabled={activePageState.page <= 1 || activePageState.loading}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:border-[#1E3A8A] hover:text-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    &lt; Anterior
                  </button>
                  {availablePages.map((page) => (
                    <button
                      key={page}
                      type="button"
                      aria-current={page === activePageState.page ? 'page' : undefined}
                      onClick={() => handlePageChange(page)}
                      disabled={activePageState.loading}
                      className={`min-w-10 rounded-lg border px-3 py-2 text-sm font-semibold tabular-nums transition-colors disabled:cursor-wait ${
                        page === activePageState.page
                          ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                          : 'border-stone-300 bg-white text-stone-700 hover:border-[#1E3A8A] hover:text-[#1E3A8A]'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handlePageChange(activePageState.page + 1)}
                    disabled={!activePageState.hasMore || activePageState.loading}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:border-[#1E3A8A] hover:text-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Siguiente / Cargar más resultados &gt;
                  </button>
                </nav>
              ) : null}

              {activeGroundingSources.length > 0 ? (
                <div className="mt-10 rounded-xl border border-stone-200 bg-[#F2EFE9]/70 p-5">
                  <h3 className="text-xs font-semibold text-stone-700">
                    Fuentes oficiales y de consulta
                  </h3>
                  <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {activeGroundingSources.slice(0, 6).map((source, index) => (
                      <li key={source.uri + index}>
                        <a
                          href={source.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 rounded-lg border border-stone-200/80 bg-white px-3 py-2 text-xs text-stone-700 hover:border-[#1E3A8A] hover:text-[#1E3A8A] transition-colors"
                        >
                          <span className="truncate">{source.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        <section
          ref={guideSectionRef}
          id="orientacion"
          className="mx-auto max-w-6xl px-6 py-12 lg:px-10 lg:py-16"
        >
          <div className="border-t border-stone-200 pt-10">
            <p className="text-xs font-medium text-stone-500">
              Metodología de estudio para Psicología Comunitaria
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-stone-900">
              Articulación entre norma jurídica, territorio y praxis
            </h2>

            <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                  <Scale className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                  <h3>01. Enfoque de derechos</h3>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-stone-600">
                  Revisa la Constitución Política, leyes sectoriales y decretos vigentes en Chile
                  para identificar obligaciones estatales, derechos exigibles y brechas de
                  implementación en los territorios.
                </p>
              </div>

              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                  <BriefcaseBusiness className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                  <h3>02. Mapeo de programas reales</h3>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-stone-600">
                  Analiza intervenciones municipales, ministeriales y de servicios públicos
                  distinguiendo iniciativas activas de experiencias finalizadas, su población
                  objetivo y su impacto psicosocial.
                </p>
              </div>

              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                  <BookOpen className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                  <h3>03. Bitácora reflexiva</h3>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-stone-600">
                  Guarda leyes, programas y evaluaciones en tu bitácora personal, registra notas
                  de terreno o preguntas para seminario y copia tus apuntes en formato estructurado.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-white/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-6 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <p>
            Observatorio Comunitario — Herramienta académica de sistematización normativa,
            programática y evaluativa en Chile. Fuentes: BCN, Gob.cl, Datos Abiertos, Mercado
            Público y DIPRES.
          </p>
        </div>
      </footer>

      <BitacoraDrawer
        isOpen={isBitacoraOpen}
        items={bitacora}
        onClose={() => setIsBitacoraOpen(false)}
        onRemoveItem={handleRemoveBitacoraItem}
        onUpdateNote={handleUpdateNote}
        onClearAll={handleClearBitacora}
      />
    </div>
  );
}
