export type BlogCategory =
  | 'Business Finances & Bookkeeping'
  | 'Business Management & Growth'
  | 'Freelancers & Self-Employed'
  | 'Nigerian Business Taxes';

export interface BlogStep {
  title: string;
  detail: string;
}

export interface BlogExampleRow {
  item: string;
  amount: string;
  note: string;
}

export interface BlogFaq {
  question: string;
  answer: string;
}

export interface BlogArticleDef {
  slug: string;
  category: BlogCategory;
  searchQuestion: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string;
  lastUpdated: string;
  readTime: string;
  directAnswer: string;
  conceptHeading: string;
  conceptParagraphs: string[];
  stepsHeading: string;
  steps: BlogStep[];
  exampleHeading: string;
  exampleIntro: string;
  exampleRows: BlogExampleRow[];
  exampleTakeaway: string;
  mistakesHeading: string;
  mistakes: string[];
  rovaHeading: string;
  rovaParagraphs: string[];
  faqs: BlogFaq[];
}
