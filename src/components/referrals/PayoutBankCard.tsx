import { useEffect, useState, type FormEvent } from 'react';
import { Building2, CheckCircle2, ShieldCheck } from 'lucide-react';
import {
  fetchPayoutAccountData,
  verifyAndSavePayoutAccount,
  type NigerianBankOption,
  type ReferralPayoutAccount,
} from '../../lib/referralService';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';

interface Props {
  initialAccount?: ReferralPayoutAccount | null;
  onVerified?: (acct: ReferralPayoutAccount) => void;
}

export default function PayoutBankCard({ initialAccount, onVerified }: Props) {
  const [banks, setBanks] = useState<NigerianBankOption[]>([]);
  const [account, setAccount] = useState<ReferralPayoutAccount | null>(initialAccount || null);
  const [editing, setEditing] = useState(!initialAccount);
  const [bankCode, setBankCode] = useState(initialAccount?.bank_code || '');
  const [accountNumber, setAccountNumber] = useState(initialAccount?.account_number || '');
  const [loadingBanks, setLoadingBanks] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    fetchPayoutAccountData()
      .then((res) => {
        if (!active) return;
        setBanks(res.banks);
        if (res.payoutAccount) {
          setAccount(res.payoutAccount);
          setBankCode(res.payoutAccount.bank_code);
          setAccountNumber(res.payoutAccount.account_number);
          setEditing(false);
        }
      })
      .catch(() => {
        // gracefully keep manual state if endpoint unavailable locally
      })
      .finally(() => {
        if (active) setLoadingBanks(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const cleanNum = accountNumber.replace(/\D/g, '');
    if (!bankCode) {
      setError('Please select your bank.');
      return;
    }
    if (cleanNum.length !== 10) {
      setError('Enter a valid 10-digit Nigerian account number (NUBAN).');
      return;
    }
    const bankName = banks.find((b) => b.code === bankCode)?.name || bankCode;
    setVerifying(true);
    try {
      const saved = await verifyAndSavePayoutAccount({
        bankCode,
        bankName,
        accountNumber: cleanNum,
      });
      setAccount(saved);
      setEditing(false);
      setSuccessMsg(`Verified via Paystack: ${saved.account_name}`);
      onVerified?.(saved);
    } catch (err: any) {
      setError(err?.message || 'Could not verify bank account via Paystack.');
    } finally {
      setVerifying(false);
    }
  }

  return (
    <Card style={{ marginBottom: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Building2 size={18} color="var(--accent-light)" />
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text-primary)' }}>
              Payout Bank Account (Paystack Verified)
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Verify your Nigerian bank account via Paystack to receive your ₦1,000 referral payouts.
            </div>
          </div>
        </div>
        {account?.verified_via_paystack && (
          <Badge variant="success">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <ShieldCheck size={12} /> Paystack Verified
            </span>
          </Badge>
        )}
      </div>

      {error && (
        <div style={{ padding: '9px 12px', marginBottom: 12, borderRadius: 'var(--radius-md)', background: 'var(--error-dim)', color: 'var(--error)', fontSize: 12.5, fontWeight: 600 }}>
          {error}
        </div>
      )}
      {successMsg && (
        <div style={{ padding: '9px 12px', marginBottom: 12, borderRadius: 'var(--radius-md)', background: 'var(--success-dim)', color: 'var(--success)', fontSize: 12.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
          <CheckCircle2 size={14} /> {successMsg}
        </div>
      )}

      {account && !editing ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{account.account_name}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              {account.bank_name} · ••••••{account.account_number.slice(-4)}
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
            Change Bank Account
          </Button>
        </div>
      ) : (
        <form onSubmit={handleVerify} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, alignItems: 'end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Bank</label>
            <select
              value={bankCode}
              onChange={(e) => setBankCode(e.target.value)}
              disabled={loadingBanks || verifying}
              required
              style={{
                height: 38, padding: '0 10px', borderRadius: 'var(--radius-md)',
                background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                color: 'var(--text-primary)', fontSize: 13, outline: 'none',
              }}
            >
              <option value="">{loadingBanks ? 'Loading Nigerian banks...' : 'Select bank'}</option>
              {banks.map((b) => (
                <option key={b.code} value={b.code}>{b.name}</option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>10-Digit Account Number</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              placeholder="0123456789"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
              disabled={verifying}
              required
              style={{
                height: 38, padding: '0 12px', borderRadius: 'var(--radius-md)',
                background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                color: 'var(--text-primary)', fontSize: 13, outline: 'none',
              }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="primary" type="submit" loading={verifying} icon={<ShieldCheck size={14} />}>
              Verify via Paystack
            </Button>
            {account && (
              <Button variant="secondary" type="button" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </Card>
  );
}

