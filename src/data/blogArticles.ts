import type { BlogArticleDef, BlogCategory } from './blogTypes';
import { BLOG_BOOKKEEPING_ARTICLES } from './blogBookkeeping';
import { BLOG_MANAGEMENT_ARTICLES } from './blogManagement';
import { BLOG_FREELANCER_ARTICLES } from './blogFreelancers';
import { BLOG_TAX_ARTICLES } from './blogTaxes';

export type { BlogArticleDef, BlogCategory };

export const BLOG_CATEGORIES: BlogCategory[] = [
  'Business Finances & Bookkeeping',
  'Business Management & Growth',
  'Freelancers & Self-Employed',
  'Nigerian Business Taxes',
];

export const BLOG_ARTICLES: BlogArticleDef[] = [
  ...BLOG_BOOKKEEPING_ARTICLES,
  ...BLOG_MANAGEMENT_ARTICLES,
  ...BLOG_FREELANCER_ARTICLES,
  ...BLOG_TAX_ARTICLES,
];

export const BLOG_ARTICLE_BY_SLUG: Record<string, BlogArticleDef> = Object.fromEntries(
  BLOG_ARTICLES.map((article) => [article.slug, article])
);
