import { QueryClient } from '@tanstack/react-query';
import { supabase, type Account, type Category, type InventoryItem } from './supabase';
import { ensureStandardAccountingCategories } from './accountingRules';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 60s fresh window — instant cross-page switching
      gcTime: 10 * 60 * 1000, // Keep cached data in memory for 10 minutes
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const queryKeys = {
  accounts: (ownerId: string) => ['accounts', ownerId] as const,
  categories: (ownerId: string) => ['categories', ownerId] as const,
  inventoryActive: (ownerId: string) => ['inventory', ownerId, 'active'] as const,
  transactions: (ownerId: string) => ['transactions', ownerId] as const,
  invoices: (ownerId: string) => ['invoices', ownerId] as const,
};

export async function fetchCachedAccounts(ownerId: string): Promise<Account[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.accounts(ownerId),
    queryFn: async () => {
      const { data } = await supabase.from('accounts').select('*').eq('user_id', ownerId).eq('is_active', true);
      return data || [];
    },
  });
}

export async function fetchCachedCategories(ownerId: string): Promise<Category[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.categories(ownerId),
    queryFn: async () => {
      const { data } = await supabase
        .from('categories')
        .select('*')
        .or(`user_id.eq.${ownerId},is_system.eq.true`);
      return ensureStandardAccountingCategories(supabase, ownerId, data || []);
    },
  });
}

export async function fetchCachedActiveInventory(ownerId: string): Promise<InventoryItem[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.inventoryActive(ownerId),
    queryFn: async () => {
      const { data } = await supabase
        .from('inventory_items')
        .select('*')
        .eq('user_id', ownerId)
        .eq('status', 'active')
        .order('name');
      return data || [];
    },
  });
}

export function invalidateFinancialCache(ownerId?: string | null) {
  if (!ownerId) return;
  void queryClient.invalidateQueries({ queryKey: queryKeys.transactions(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.accounts(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.inventoryActive(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.invoices(ownerId) });
}
