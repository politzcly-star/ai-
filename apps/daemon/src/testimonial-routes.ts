import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { listActiveTestimonials, listActiveCompanyLogos } from './db.js';

export function buildTestimonialRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // GET /api/testimonials - List active testimonials (public)
  router.get('/testimonials', (req: Request, res: Response) => {
    try {
      const testimonials = listActiveTestimonials(_db);
      res.json({
        testimonials: testimonials.map((t) => ({
          id: t.id,
          authorName: t.authorName,
          authorTitle: t.authorTitle,
          authorCompany: t.authorCompany,
          authorAvatarUrl: t.authorAvatarUrl,
          quote: t.quote,
          rating: t.rating,
          isFeatured: t.isFeatured,
        })),
      });
    } catch (err) {
      console.error('[testimonials/list]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list testimonials' } });
    }
  });

  // GET /api/company-logos - List active company logos (public)
  router.get('/company-logos', (req: Request, res: Response) => {
    try {
      const logos = listActiveCompanyLogos(_db);
      res.json({
        logos: logos.map((l) => ({
          id: l.id,
          companyName: l.companyName,
          logoUrl: l.logoUrl,
          websiteUrl: l.websiteUrl,
        })),
      });
    } catch (err) {
      console.error('[company-logos/list]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list company logos' } });
    }
  });

  return router;
}
