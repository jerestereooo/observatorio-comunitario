import type { GroundingSource } from '../types';

interface SearchResponseWithSources {
  groundingSources: GroundingSource[];
  items: Array<{ fuentes: GroundingSource[] }>;
}

export function normalizeSearchSources<T extends SearchResponseWithSources>(
  response: T,
  fallbackUri: string,
): T {
  const normalize = (sources: GroundingSource[]) =>
    sources.map((source) => {
      try {
        const url = new URL(source.uri);
        const isWebUrl = url.protocol === 'http:' || url.protocol === 'https:';
        const isTechnicalApiUrl = url.pathname.toLowerCase().startsWith('/api/3/action/');
        return isWebUrl && !isTechnicalApiUrl ? source : { ...source, uri: fallbackUri };
      } catch {
        return { ...source, uri: fallbackUri };
      }
    });

  return {
    ...response,
    groundingSources: normalize(response.groundingSources),
    items: response.items.map((item) => ({
      ...item,
      fuentes: normalize(item.fuentes),
    })),
  };
}
