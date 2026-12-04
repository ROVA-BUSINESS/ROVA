import { useState } from 'react';
import { 
  Mail, MessageSquare, Download, Share2, 
  Send as TelegramIcon, Globe 
} from 'lucide-react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import WhatsAppIcon from './ui/WhatsAppIcon';
import { formatCurrency, formatDate } from '../lib/format';

export interface ShareDocumentData {
  type: 'invoice' | 'receipt';
  documentId?: string;
  paymentLinkUrl?: string;
  documentNumber: string;
  recipientName: string;
  recipientPhone?: string;
  recipientEmail?: string;
  amount: number;
  amountPaid?: number;
  balanceDue?: number;
  issueDate?: string;
  dueDate?: string;
  paymentMethod?: string;
  status?: string;
  businessName: string;
  notes?: string;
  onDownloadPDF?: () => void;
  onGeneratePdfFile?: () => Promise<File>;
}

interface Props {
  open: boolean;
  onClose: () => void;
  data: ShareDocumentData | null;
}

export default function ShareDocumentModal({ open, onClose, data }: Props) {
  if (!data) return null;

  const [phone, setPhone] = useState(data.recipientPhone || '');
  const [email, setEmail] = useState(data.recipientEmail || '');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const downloadFileObject = (file: File) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const getPdfFileOrDownloadFallback = async (): Promise<File | null> => {
    if (!data.onGeneratePdfFile) {
      data.onDownloadPDF?.();
      return null;
    }
    setPdfBusy(true);
    setPdfNotice(null);
    try {
      const file = await data.onGeneratePdfFile();
      return file;
    } finally {
      setPdfBusy(false);
    }
  };

  const cleanPhone = phone.replace(/\D/g, '');
  const internationalPhone = cleanPhone
    ? (cleanPhone.startsWith('0') ? `234${cleanPhone.slice(1)}` : cleanPhone)
    : '';

  // Generate formatted message text
  const isInvoice = data.type === 'invoice';
  const docTitle = isInvoice ? 'Invoice' : 'Payment Receipt';
  const paymentUrl = data.paymentLinkUrl || (isInvoice && data.documentId 
    ? `${window.location.origin}/pay/invoice/${data.documentId}`
    : '');
  
  const shareText = isInvoice
    ? `Hello ${data.recipientName || 'Customer'},\n\nHere is your official invoice from ${data.businessName || 'ROVA Business'}:\n\n` +
      `📄 Invoice No: ${data.documentNumber}\n` +
      `📅 Issue Date: ${data.issueDate ? formatDate(data.issueDate) : 'N/A'}\n` +
      (data.dueDate ? `⏰ Due Date: ${formatDate(data.dueDate)}\n` : '') +
      `💰 Total Amount: ${formatCurrency(data.amount)}\n` +
      (data.amountPaid !== undefined ? `✅ Amount Paid: ${formatCurrency(data.amountPaid)}\n` : '') +
      (data.balanceDue !== undefined && data.balanceDue > 0 ? `⚠️ Balance Due: ${formatCurrency(data.balanceDue)}\n` : '') +
      (data.status ? `📌 Status: ${data.status.toUpperCase()}\n` : '') +
      (paymentUrl && (data.balanceDue === undefined || data.balanceDue > 0) ? `\n💳 Pay Online or in Instalments:\n${paymentUrl}\n` : '') +
      (data.notes ? `\nNote: ${data.notes}\n` : '') +
      `\nThank you for your business! Please let us know once payment has been processed.`
    : `Hello ${data.recipientName || 'Customer'},\n\nHere is your official payment receipt from ${data.businessName || 'ROVA Business'}:\n\n` +
      `🧾 Receipt No: ${data.documentNumber}\n` +
      `📅 Payment Date: ${data.issueDate ? formatDate(data.issueDate) : 'N/A'}\n` +
      (data.paymentMethod ? `💳 Payment Method: ${data.paymentMethod}\n` : '') +
      `💰 Amount Paid: ${formatCurrency(data.amount)}\n` +
      `✅ Status: PAYMENT RECEIVED & CONFIRMED\n` +
      (data.notes ? `\nNote: ${data.notes}\n` : '') +
      `\nThank you for choosing ${data.businessName || 'us'}!`;

  const emailSubject = `${docTitle} ${data.documentNumber} from ${data.businessName || 'ROVA Business'}`;

  // Medium handlers
  const handleWhatsApp = async () => {
    const file = await getPdfFileOrDownloadFallback();
    if (file && typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: emailSubject });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    if (file) {
      downloadFileObject(file);
      setPdfNotice(`Downloaded ${file.name} — attach the PDF file in WhatsApp to send.`);
    }
    const shortCover = `Hello ${data.recipientName || 'there'}, please find attached your ${docTitle.toLowerCase()} (${data.documentNumber}) PDF from ${data.businessName || 'us'}.`;
    const encoded = encodeURIComponent(shortCover);
    const url = internationalPhone
      ? `https://wa.me/${internationalPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, '_blank');
  };

  const handleTelegram = async () => {
    const file = await getPdfFileOrDownloadFallback();
    if (file && typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: emailSubject });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    if (file) {
      downloadFileObject(file);
      setPdfNotice(`Downloaded ${file.name} — attach the PDF file in Telegram to send.`);
    }
    const encodedText = encodeURIComponent(`${docTitle} ${data.documentNumber} (PDF attached) from ${data.businessName || 'ROVA'}`);
    const url = `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodedText}`;
    window.open(url, '_blank');
  };

  const handleDefaultEmail = async () => {
    const file = await getPdfFileOrDownloadFallback();
    if (file) {
      downloadFileObject(file);
      setPdfNotice(`Downloaded ${file.name} — attach this PDF file in your email client.`);
    }
    const encodedSubject = encodeURIComponent(emailSubject);
    const encodedBody = encodeURIComponent(
      `Hello ${data.recipientName || 'there'},\n\nPlease find attached ${docTitle} ${data.documentNumber} (PDF) from ${data.businessName || 'us'}.\n\nAmount: ${formatCurrency(data.amount)}`
    );
    const url = `mailto:${email || ''}?subject=${encodedSubject}&body=${encodedBody}`;
    window.location.href = url;
  };

  const handleSMS = () => {
    const encodedBody = encodeURIComponent(shareText);
    const url = internationalPhone ? `sms:${internationalPhone}?body=${encodedBody}` : `sms:?body=${encodedBody}`;
    window.location.href = url;
  };

  const handleTwitter = () => {
    const shortText = `${docTitle} ${data.documentNumber} for ${data.recipientName} - ${formatCurrency(data.amount)} via ${data.businessName}`;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shortText)}`;
    window.open(url, '_blank');
  };

  const handleDeviceShare = async () => {
    const file = await getPdfFileOrDownloadFallback();
    if (file && typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: emailSubject,
        });
        return;
      } catch (err: any) {
        if (err.name === 'AbortError') return;
      }
    }
    if (file) {
      downloadFileObject(file);
      setPdfNotice(`Saved ${file.name} as a PDF document — ready to attach and share!`);
      return;
    }
    if (data.onDownloadPDF) {
      data.onDownloadPDF();
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareText).catch(() => {});
      setPdfNotice('Summary copied to clipboard.');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Share ${docTitle}`} size="md">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        
        {/* Document Mini-Card */}
        <div
          style={{
            padding: '14px 16px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--bg-border)',
            borderRadius: 'var(--radius-lg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--accent-light)', letterSpacing: '0.5px' }}>
              {docTitle} · {data.documentNumber}
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
              {data.recipientName || 'Valued Customer'}
            </div>
            {data.issueDate && (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                Date: {formatDate(data.issueDate)}
              </div>
            )}
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total</div>
            <div style={{ fontSize: 18, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--success)' }}>
              {formatCurrency(data.amount)}
            </div>
            {data.balanceDue !== undefined && data.balanceDue > 0 && (
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--warning)', marginTop: 2 }}>
                Due: {formatCurrency(data.balanceDue)}
              </div>
            )}
          </div>
        </div>

        {/* Contact fields for recipient */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>WhatsApp / Phone</label>
            <input
              type="tel"
              placeholder="Enter phone number"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 12px',
                background: 'var(--bg-base)',
                border: '1px solid var(--bg-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                fontSize: 13,
                outline: 'none',
              }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Recipient Email</label>
            <input
              type="email"
              placeholder="customer@email.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 12px',
                background: 'var(--bg-base)',
                border: '1px solid var(--bg-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                fontSize: 13,
                outline: 'none',
              }}
            />
          </div>
        </div>

        {/* Sharing Channels Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)' }}>
            Choose Medium
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {/* WhatsApp */}
            <button
              type="button"
              onClick={handleWhatsApp}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '11px 12px',
                background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.15), rgba(18, 140, 62, 0.15))',
                border: '1px solid rgba(37, 211, 102, 0.4)',
                borderRadius: 'var(--radius-md)',
                color: '#25D366',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 12.5,
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(37, 211, 102, 0.25)';
                (e.currentTarget as HTMLElement).style.borderColor = '#25D366';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.background = 'linear-gradient(135deg, rgba(37, 211, 102, 0.15), rgba(18, 140, 62, 0.15))';
                (e.currentTarget as HTMLElement).style.borderColor = 'rgba(37, 211, 102, 0.4)';
              }}
            >
              <WhatsAppIcon size={17} />
              <span>WhatsApp</span>
            </button>

            {/* Telegram */}
            <button
              type="button"
              onClick={handleTelegram}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '11px 12px',
                background: 'rgba(34, 158, 217, 0.12)',
                border: '1px solid rgba(34, 158, 217, 0.4)',
                borderRadius: 'var(--radius-md)',
                color: '#229ED9',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 12.5,
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(34, 158, 217, 0.22)';
                (e.currentTarget as HTMLElement).style.borderColor = '#229ED9';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(34, 158, 217, 0.12)';
                (e.currentTarget as HTMLElement).style.borderColor = 'rgba(34, 158, 217, 0.4)';
              }}
            >
              <TelegramIcon size={17} color="#229ED9" />
              <span>Telegram</span>
            </button>

            {/* Email App */}
            <button
              type="button"
              onClick={handleDefaultEmail}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '11px 12px',
                background: 'rgba(59, 130, 246, 0.12)',
                border: '1px solid rgba(59, 130, 246, 0.35)',
                borderRadius: 'var(--radius-md)',
                color: '#60a5fa',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 12.5,
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(59, 130, 246, 0.22)';
                (e.currentTarget as HTMLElement).style.borderColor = '#3b82f6';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(59, 130, 246, 0.12)';
                (e.currentTarget as HTMLElement).style.borderColor = 'rgba(59, 130, 246, 0.35)';
              }}
            >
              <Mail size={17} color="#3b82f6" />
              <span>Email App</span>
            </button>

            {/* SMS */}
            <button
              type="button"
              onClick={handleSMS}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '11px 12px',
                background: 'rgba(234, 179, 8, 0.12)',
                border: '1px solid rgba(234, 179, 8, 0.35)',
                borderRadius: 'var(--radius-md)',
                color: '#facc15',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 12.5,
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(234, 179, 8, 0.22)';
                (e.currentTarget as HTMLElement).style.borderColor = '#eab308';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(234, 179, 8, 0.12)';
                (e.currentTarget as HTMLElement).style.borderColor = 'rgba(234, 179, 8, 0.35)';
              }}
            >
              <MessageSquare size={17} color="#facc15" />
              <span>SMS / Text</span>
            </button>

            {/* X / Twitter */}
            <button
              type="button"
              onClick={handleTwitter}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '11px 12px',
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 12.5,
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(255, 255, 255, 0.12)';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(255, 255, 255, 0.06)';
              }}
            >
              <Globe size={17} />
              <span>X (Twitter)</span>
            </button>

            {/* Device / Apps Share Sheet */}
            <button
              type="button"
              onClick={handleDeviceShare}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '11px 12px',
                background: 'rgba(168, 85, 247, 0.12)',
                border: '1px solid rgba(168, 85, 247, 0.35)',
                borderRadius: 'var(--radius-md)',
                color: '#c084fc',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 12.5,
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(168, 85, 247, 0.22)';
                (e.currentTarget as HTMLElement).style.borderColor = '#a855f7';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(168, 85, 247, 0.12)';
                (e.currentTarget as HTMLElement).style.borderColor = 'rgba(168, 85, 247, 0.35)';
              }}
            >
              <Share2 size={17} color="#c084fc" />
              <span>More Apps</span>
            </button>
          </div>
        </div>

        {pdfNotice && (
          <div style={{ padding: '9px 12px', borderRadius: 'var(--radius-md)', background: 'var(--accent-dim)', color: 'var(--accent-light)', fontSize: 12, fontWeight: 600 }}>
            {pdfNotice}
          </div>
        )}

        {/* Action Buttons Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            flexWrap: 'wrap',
            gap: 8,
            borderTop: '1px solid var(--bg-border)',
            paddingTop: 12,
          }}
        >
          {data.onGeneratePdfFile && (
            <Button variant="primary" loading={pdfBusy} icon={<Share2 size={14} />} onClick={handleDeviceShare}>
              Share PDF
            </Button>
          )}
          {data.onDownloadPDF && (
            <Button variant="secondary" icon={<Download size={14} />} onClick={data.onDownloadPDF}>
              Print / Save PDF
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>

      </div>
    </Modal>
  );
}
