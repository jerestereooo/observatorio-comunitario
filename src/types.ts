export interface GroundingSource {
  title: string;
  uri: string;
}

export type SearchIntensity = 'light' | 'medium' | 'heavy';

export interface LegalNorm {
  id: string;
  nombreNorma: string;
  tipoNorma: string;
  anioOPublicacion: string;
  resumen: string;
  derechosObligaciones: string[];
  sanciones: string;
  relevanciaComunitaria: string;
  fuentes: GroundingSource[];
}

export type ProjectStatus = 'En ejecución' | 'Finalizado';
export type ProjectSourceType = 'Programa público regular' | 'Licitación / convenio adjudicado';

export interface CommunityProject {
  id: string;
  nombreProyecto: string;
  tipoIniciativa: ProjectSourceType;
  organismoComprador: string;
  institucionEjecutora: string;
  territorio: string;
  estado: ProjectStatus;
  periodo: string;
  poblacionObjetivo: string;
  analisisImpacto: string;
  fuentes: GroundingSource[];
}

export interface ProgramEvaluation {
  nombreProyecto: string;
  institucionEvaluadora: string;
  tipoEvaluacion: string;
  anioEvaluacion: string;
  hallazgosPrincipales: string;
  fuentes: GroundingSource[];
}

export interface PublicPolicy {
  id: string;
  nombrePolitica: string;
  ministerioResponsable: string;
  horizonteTemporal: string;
  ejesEstrategicos: string[];
  alcanceTerritorial: string;
  fuentes: GroundingSource[];
}

export interface SearchLegalResponse {
  query: string;
  page: number;
  items: LegalNorm[];
  groundingSources: GroundingSource[];
  searchQueries: string[];
}

export interface SearchProjectsResponse {
  query: string;
  page: number;
  items: CommunityProject[];
  groundingSources: GroundingSource[];
  searchQueries: string[];
}

export interface SearchEvaluationsResponse {
  query: string;
  page: number;
  items: ProgramEvaluation[];
  groundingSources: GroundingSource[];
  searchQueries: string[];
}

export interface SearchPoliciesResponse {
  query: string;
  page: number;
  items: PublicPolicy[];
  groundingSources: GroundingSource[];
  searchQueries: string[];
}

export interface BitacoraItem {
  id: string;
  category: 'legal' | 'project' | 'evaluation' | 'policy';
  queryContext: string;
  savedAt: string;
  notaPersonal: string;
  data: LegalNorm | CommunityProject | ProgramEvaluation | PublicPolicy;
}
