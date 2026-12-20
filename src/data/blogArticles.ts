import type { BlogArticleDef, BlogCategory } from './blogTypes';
import { BLOG_BOOKKEEPING_ARTICLES } from './blogBookkeeping';
import { BLOG_MANAGEMENT_ARTICLES } from './blogManagement';
import { BLOG_FREELANCER_ARTICLES } from './blogFreelancers';
import { BLOG_TAX_ARTICLES } from './blogTaxes';
import { BLOG_PROFIT_ARTICLES } from './blogProfit';
import { BLOG_DAILY_SALES_ARTICLES } from './blogDailySales';
import { BLOG_CUSTOMERS_DEBTS_ARTICLES } from './blogCustomersDebts';
import { BLOG_EXPENSES_ARTICLES } from './blogExpenses';
import { BLOG_NIGERIAN_BUSINESS_ARTICLES } from './blogNigerianBusiness';
import { BLOG_AUTOMATION_ARTICLES } from './blogAutomation';
import { BLOG_APPS_NIGERIA_ARTICLES } from './blogAppsNigeria';
import { BLOG_NIGERIAN_TAX_BASICS_ARTICLES } from './blogNigerianTaxBasics';
import { BLOG_NIGERIAN_TAX_COMPLIANCE_ARTICLES } from './blogNigerianTaxCompliance';
import { BLOG_NIGERIAN_TAX_DEEP_DIVE_ARTICLES } from './blogNigerianTaxDeepDive';
import { BLOG_NIGERIAN_TAX_SEARCH_FAQ_ARTICLES } from './blogNigerianTaxSearchFaq';
import { BLOG_NIGERIAN_TAX_HIGH_INTENT_ARTICLES } from './blogNigerianTaxHighIntent';
import { BLOG_NIGERIAN_TAX_SPECIAL_TOPICS_ARTICLES } from './blogNigerianTaxSpecialTopics';
import { BLOG_ROVA_PRICING_AND_TAXES_ARTICLES } from './blogRovaPricingAndTaxes';
import { BLOG_TAX_FILING_SEO_ARTICLES } from './blogTaxFilingSeo';
import { BLOG_TAX_POPULAR_QUESTIONS_ARTICLES } from './blogTaxPopularQuestions';
import { BLOG_BOOKKEEPING_SEO_ARTICLES } from './blogBookkeepingSeo';
import { BLOG_PROFIT_MARGIN_SEO_ARTICLES } from './blogProfitMarginSeo';

export type { BlogArticleDef, BlogCategory };

export const BLOG_CATEGORIES: BlogCategory[] = [
  'Business Finances & Bookkeeping',
  'Business Management & Growth',
  'Freelancers & Self-Employed',
  'Nigerian Business Taxes',
];

export const BLOG_ARTICLES: BlogArticleDef[] = [
  ...BLOG_ROVA_PRICING_AND_TAXES_ARTICLES,
  ...BLOG_TAX_POPULAR_QUESTIONS_ARTICLES,
  ...BLOG_TAX_FILING_SEO_ARTICLES,
  ...BLOG_BOOKKEEPING_SEO_ARTICLES,
  ...BLOG_PROFIT_MARGIN_SEO_ARTICLES,
  ...BLOG_NIGERIAN_TAX_HIGH_INTENT_ARTICLES,
  ...BLOG_NIGERIAN_TAX_SPECIAL_TOPICS_ARTICLES,
  ...BLOG_NIGERIAN_TAX_SEARCH_FAQ_ARTICLES,
  ...BLOG_NIGERIAN_TAX_DEEP_DIVE_ARTICLES,
  ...BLOG_NIGERIAN_TAX_BASICS_ARTICLES,
  ...BLOG_NIGERIAN_TAX_COMPLIANCE_ARTICLES,
  ...BLOG_APPS_NIGERIA_ARTICLES,
  ...BLOG_BOOKKEEPING_ARTICLES,
  ...BLOG_PROFIT_ARTICLES,
  ...BLOG_DAILY_SALES_ARTICLES,
  ...BLOG_MANAGEMENT_ARTICLES,
  ...BLOG_CUSTOMERS_DEBTS_ARTICLES,
  ...BLOG_EXPENSES_ARTICLES,
  ...BLOG_NIGERIAN_BUSINESS_ARTICLES,
  ...BLOG_AUTOMATION_ARTICLES,
  ...BLOG_FREELANCER_ARTICLES,
  ...BLOG_TAX_ARTICLES,
];

export const BLOG_ARTICLE_BY_SLUG: Record<string, BlogArticleDef> = Object.fromEntries(
  BLOG_ARTICLES.map((article) => [article.slug, article])
);
