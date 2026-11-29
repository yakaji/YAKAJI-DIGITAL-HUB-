import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, Wallet } from 'lucide-react';
import { buildCryptoQrPayload } from '../utils/cryptoQrAndEmail';

type CryptoTransferViewMode = 'qr' | 'address';

interface CryptoWalletQrPanelProps {
  address: string;
  coin: string;
  symbol: string;
  network: string;
  amountUsdt?: number;
  instructions?: string;
  defaultMode?: CryptoTransferViewMode;
  compact?: boolean;
  onCopied?: (message: string) => void;
}

export function CryptoWalletQrPanel({
  address,
  coin,
  symbol,
  network,
  amountUsdt,
  instructions,
  defaultMode = 'qr',
  compact = false,
  onCopied,
}: CryptoWalletQrPanelProps) {
  const [mode, setMode] = useState<CryptoTransferViewMode>(defaultMode);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrFailed, setQrFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const exactAddress = buildCryptoQrPayload(address);

  useEffect(() => {
    let active = true;
    setQrFailed(false);
    if (!exactAddress) {
      setQrDataUrl('');
      return () => {
        active = false;
      };
    }
    QRCode.toDataURL(exactAddress, {
      width: compact ? 184 : 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f241b',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) {
          setQrFailed(true);
          setQrDataUrl('');
        }
      });
    return () => {
      active = false;
    };
  }, [exactAddress, compact]);

  function handleCopyAddress() {
    if (!exactAddress) return;
    navigator.clipboard?.writeText(exactAddress).then(() => {
      setCopied(true);
      onCopied?.(`${symbol} (${network}) wallet address copied.`);
      window.setTimeout(() => setCopied(false), 2000);
    });
  }

  function handleDownloadQr() {
    if (!qrDataUrl || !exactAddress) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `yakaji-${symbol.toLowerCase()}-${network.toLowerCase()}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  if (!exactAddress) return null;

  return (
    <div className={'crypto-wallet-box' + (compact ? ' is-compact' : '')}>
      <div className="crypto-wallet-box-head">
        <div>
          <small>
            Receiving wallet · {coin} ({symbol} · {network})
          </small>
        </div>
        <div
          className="crypto-transfer-mode-tabs"
          role="tablist"
          aria-label="Choose crypto payment option"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'qr'}
            className={'crypto-transfer-tab' + (mode === 'qr' ? ' is-active' : '')}
            onClick={() => setMode('qr')}
          >
            <QrCode size={14} aria-hidden="true" />
            <span>QR Code</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'address'}
            className={'crypto-transfer-tab' + (mode === 'address' ? ' is-active' : '')}
            onClick={() => setMode('address')}
          >
            <Wallet size={14} aria-hidden="true" />
            <span>Wallet Address</span>
          </button>
        </div>
      </div>

      {mode === 'qr' ? (
        <div className="crypto-qr-panel">
          <div className="crypto-qr-frame">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${symbol} ${network} wallet address ${exactAddress}`}
                className="crypto-qr-image"
                width={compact ? 168 : 200}
                height={compact ? 168 : 200}
              />
            ) : (
              <div className="crypto-qr-fallback">
                {qrFailed ? 'QR unavailable — use Wallet Address tab' : 'Generating QR...'}
              </div>
            )}
          </div>
          <div className="crypto-qr-copy-col">
            <p className="crypto-qr-caption">
              Scan this QR code with your wallet app to auto-fill the exact <b>{symbol} ({network})</b> receiving address
              {typeof amountUsdt === 'number' && amountUsdt > 0
                ? `, then send ${amountUsdt.toFixed(2)} USDT.`
                : '.'}
            </p>
            <div className="crypto-qr-address-preview">
              <small>Encoded wallet address</small>
              <code className="crypto-address-mono">{exactAddress}</code>
            </div>
            <div className="crypto-qr-actions">
              <button
                type="button"
                className="secondary-btn crypto-copy-inline"
                onClick={handleCopyAddress}
              >
                {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                <span>{copied ? 'Address copied' : 'Copy address'}</span>
              </button>
              {qrDataUrl && (
                <button
                  type="button"
                  className="secondary-btn crypto-copy-inline"
                  onClick={handleDownloadQr}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>Save QR</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="crypto-address-panel">
          <code className="crypto-address-mono">{exactAddress}</code>
          <div className="crypto-qr-actions">
            <button
              type="button"
              className="secondary-btn crypto-copy-inline"
              onClick={handleCopyAddress}
            >
              {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              <span>{copied ? 'Address copied' : 'Copy exact wallet address'}</span>
            </button>
          </div>
        </div>
      )}

      {instructions && <small className="crypto-wallet-note">{instructions}</small>}
    </div>
  );
}
