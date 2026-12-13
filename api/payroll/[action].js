import { createClient } from '@supabase/supabase-js';
import { validatePayrollBatch } from '../../server/payroll/engine.js';

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://aooujupyoyyvolztbzjt.supabase.co';
const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  '';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authHeader = String(req.headers?.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false },
  });
  const { data: userRes, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !userRes?.user) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  const action = String(req.query?.action || '').trim();
  if (action === 'validate') {
    const result = validatePayrollBatch(req.body || {});
    return res.status(200).json({ success: true, ...result });
  }

  return res.status(404).json({ error: `Unknown payroll action: ${action}` });
}
