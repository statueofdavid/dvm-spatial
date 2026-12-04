import { PagesContext } from '../utils/types';

export interface AtsTarget {
  company: string;
  provider: 'greenhouse' | 'lever' | 'ashby';
  slug: string;
}

export interface AtsRole {
  id: string;
  company: string;
  provider: string;
  title: string;
  location: string;
  url: string;
  updatedAt: string;
}

const DEFAULT_TARGETS: AtsTarget[] = [
  { company: 'Cloudflare', provider: 'greenhouse', slug: 'cloudflare' },
  { company: 'Anthropic', provider: 'greenhouse', slug: 'anthropic' },
  { company: 'Figma', provider: 'greenhouse', slug: 'figma' },
  { company: 'Linear', provider: 'ashby', slug: 'linear' },
  { company: 'Vercel', provider: 'greenhouse', slug: 'vercel' },
];

const ROLE_KEYWORDS = ['frontend', 'typescript', 'react', 'spatial', 'design engineer', 'systems', 'webgl', 'product engineer'];

export const onRequestGet = async (context: PagesContext): Promise<Response> => {
  const startedAt = Date.now();
  const url = new URL(context.request.url);
  const customFilter = (url.searchParams.get('q') || '').trim().toLowerCase();
  const roles: AtsRole[] = [];
  const boardStatus: Record<string, { ok: boolean; total: number }> = {};

  await Promise.allSettled(
    DEFAULT_TARGETS.map(async (target) => {
      if (target.provider === 'greenhouse') {
        const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${target.slug}/jobs`);
        if (!res.ok) {
          boardStatus[target.company] = { ok: false, total: 0 };
          return;
        }
        const json: any = await res.json();
        const jobs: any[] = json?.jobs || [];
        boardStatus[target.company] = { ok: true, total: jobs.length };
        for (const j of jobs) {
          const title = String(j.title || '');
          const lower = title.toLowerCase();
          const matches = customFilter ? lower.includes(customFilter) : ROLE_KEYWORDS.some((kw) => lower.includes(kw));
          if (matches) {
            roles.push({
              id: `gh-${target.slug}-${j.id}`,
              company: target.company,
              provider: 'Greenhouse',
              title,
              location: j.location?.name || 'Remote / Hybrid',
              url: j.absolute_url,
              updatedAt: j.updated_at || '',
            });
          }
        }
      } else if (target.provider === 'lever') {
        const res = await fetch(`https://api.lever.co/v0/postings/${target.slug}?mode=json`);
        if (!res.ok) {
          boardStatus[target.company] = { ok: false, total: 0 };
          return;
        }
        const jobs: any[] = await res.json();
        boardStatus[target.company] = { ok: true, total: jobs.length };
        for (const j of jobs) {
          const title = String(j.text || '');
          const lower = title.toLowerCase();
          const matches = customFilter ? lower.includes(customFilter) : ROLE_KEYWORDS.some((kw) => lower.includes(kw));
          if (matches) {
            roles.push({
              id: `lever-${target.slug}-${j.id}`,
              company: target.company,
              provider: 'Lever',
              title,
              location: j.categories?.location || 'Remote',
              url: j.hostedUrl,
              updatedAt: j.createdAt ? new Date(j.createdAt).toISOString() : '',
            });
          }
        }
      } else if (target.provider === 'ashby') {
        const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${target.slug}`);
        if (!res.ok) {
          boardStatus[target.company] = { ok: false, total: 0 };
          return;
        }
        const json: any = await res.json();
        const jobs: any[] = json?.jobs || [];
        boardStatus[target.company] = { ok: true, total: jobs.length };
        for (const j of jobs) {
          const title = String(j.title || '');
          const lower = title.toLowerCase();
          const matches = customFilter ? lower.includes(customFilter) : ROLE_KEYWORDS.some((kw) => lower.includes(kw));
          if (matches) {
            roles.push({
              id: `ashby-${target.slug}-${j.id}`,
              company: target.company,
              provider: 'Ashby',
              title,
              location: j.location || 'Remote',
              url: j.jobUrl,
              updatedAt: j.publishedAt || '',
            });
          }
        }
      }
    })
  );

  return new Response(
    JSON.stringify({
      checkedAt: Date.now(),
      durationMs: Date.now() - startedAt,
      boards: boardStatus,
      roles,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    }
  );
};