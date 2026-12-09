/**
 * Developer & Test Account Configuration
 * Contains whitelisted developer emails and secret bypass codes for testing without Paystack charges.
 */

export const DEV_EMAILS = [
  'kola.victor14@gmail.com',
  'davidomoniyi33@gmail.com',
];

export const DEV_BYPASS_PLAN_MAP: Record<string, 'basic_monthly' | 'business_monthly'> = {
  DEV_BYPASS_2026: 'business_monthly',
  ROVA_DEV_FREE: 'business_monthly',
  DEV_BYPASS_3K: 'basic_monthly',
};

export const DEV_BYPASS_CODES = Object.keys(DEV_BYPASS_PLAN_MAP);

/**
 * Checks whether the given email belongs to a whitelisted developer account.
 */
export function isDeveloperEmail(email?: string | null): boolean {
  if (!email) return false;
  const cleanEmail = email.trim().toLowerCase();
  return DEV_EMAILS.some(devEmail => devEmail.toLowerCase() === cleanEmail);
}

/**
 * Returns the subscription plan associated with a developer bypass code, or null if not a bypass code.
 */
export function getDeveloperBypassPlan(reference?: string | null): 'basic_monthly' | 'business_monthly' | null {
  if (!reference) return null;
  const cleanRef = reference.trim().toUpperCase();
  return DEV_BYPASS_PLAN_MAP[cleanRef] ?? null;
}

/**
 * Checks whether the reference code is a valid developer secret bypass code.
 */
export function isDeveloperBypassCode(reference?: string | null): boolean {
  return getDeveloperBypassPlan(reference) !== null;
}
