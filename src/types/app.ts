export type AppScreen =
  | 'search'
  | '404-stadium'
  | 'haunted-transition'
  | 'horror-runner';

export type SearchCategory = 'web' | 'news' | 'images';

export type GoalChoice = 'crypt-run' | 'home' | 'inferno-run';

export type RunnerVariant = 'crypt' | 'inferno';

export interface SearchResultItem {
  title: string;
  url: string;
  domain: string;
  snippet: string;
}

export interface SearchResponseData {
  query: string;
  category: SearchCategory;
  summary: string;
  results: SearchResultItem[];
  relatedQueries: string[];
  timestamp: number;
}

export interface UrlCheckResponse {
  isUrl: boolean;
  exists: boolean;
  status?: number;
  normalizedUrl: string;
  title?: string;
  reason?: string;
}

export interface BrokenUrlContext {
  url: string;
  reason: string;
  status: number;
}
