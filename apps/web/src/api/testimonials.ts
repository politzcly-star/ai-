// Testimonials API client

export interface Testimonial {
  id: string;
  authorName: string;
  authorTitle: string | null;
  authorCompany: string | null;
  authorAvatarUrl: string | null;
  quote: string;
  rating: number | null;
  isFeatured: boolean;
}

export interface CompanyLogo {
  id: string;
  companyName: string;
  logoUrl: string;
  websiteUrl: string | null;
}

export interface ListTestimonialsResponse {
  testimonials: Testimonial[];
}

export interface ListCompanyLogosResponse {
  logos: CompanyLogo[];
}

/**
 * Fetch active testimonials (public)
 */
export async function listTestimonials(): Promise<ListTestimonialsResponse> {
  const resp = await fetch('/api/testimonials');
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<ListTestimonialsResponse>;
}

/**
 * Fetch active company logos (public)
 */
export async function listCompanyLogos(): Promise<ListCompanyLogosResponse> {
  const resp = await fetch('/api/company-logos');
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<ListCompanyLogosResponse>;
}
