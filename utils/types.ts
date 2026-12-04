export interface Env {
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
  GITHUB_TOKEN?: string;
  MONKEY_TYPE_TOKEN?: string;
  STACKOVERFLOW_TOKEN?: string;
  STEAM_TOKEN?: string;
  X_BEARER_TOKEN?: string;
}

export interface PagesContext {
  request: Request;
  env: Env;
}

export type NodeStatus = 'ONLINE' | 'UNCONFIGURED' | 'ERROR';

export interface NodeTelemetry {
  status: NodeStatus;
  code: number;
  auth?: string;
  timestamp: number;
  main?: string;
  sub?: string;
  meta?: number;
  latencyMs: number;
  [key: string]: unknown;
}

export type PublicSource = 'hackernews' | 'bluesky' | 'mastodon' | 'x';

export interface PublicVoiceItem {
  id: string;
  source: PublicSource;
  author: string;
  handle: string;
  title?: string;
  body: string;
  url: string;
  timestamp: number;
  score: number;
  replies: number;
  featured?: boolean;
}