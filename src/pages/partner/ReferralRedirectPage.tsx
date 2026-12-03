import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { captureReferralCodeFromUrl, isReferralSubdomain } from '../../lib/referralService';

/**
 * Short referral redirect handler for:
 * - https://refer.rovabusiness.com/r/ROVA-XXXXXX
 * - https://www.rovabusiness.com/r/ROVA-XXXXXX
 */
export default function ReferralRedirectPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    const cleanCode = (code || '').trim().toUpperCase();
    if (cleanCode) {
      captureReferralCodeFromUrl(`?ref=${encodeURIComponent(cleanCode)}`);
    }

    if (isReferralSubdomain()) {
      const targetBase = 'https://www.rovabusiness.com';
      const targetUrl = cleanCode
        ? `${targetBase}/signup?ref=${encodeURIComponent(cleanCode)}`
        : `${targetBase}/signup`;
      window.location.replace(targetUrl);
      return;
    }

    navigate(cleanCode ? `/signup?ref=${encodeURIComponent(cleanCode)}` : '/signup', { replace: true });
  }, [code, navigate]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-base)', color: 'var(--text-secondary)', fontSize: 14 }}>
      Applying referral code & redirecting to ROVA signup...
    </div>
  );
}

