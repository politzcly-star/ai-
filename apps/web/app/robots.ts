import type { MetadataRoute } from 'next';

// Only the marketing surface is indexable. /projects and the protected
// catch-all still resolve for direct visits, but crawlers shouldn't pull
// them into search results — they are per-user SPA views.
//
// `output: 'export'` requires every route to be statically pre-renderable;
// the dynamic export makes the intent explicit so Next.js doesn't try to
// defer resolution to request time (which it can't during static export).
export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ai.taolong.com';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/projects'],
        disallow: ['/projects/*', '/admin', '/admin/*', '/api/'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
