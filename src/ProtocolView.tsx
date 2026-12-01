import { useEffect, useState } from 'react';
import { useLearnT } from './texts';
import { clock, protocolText, type Protocol } from './worksheet/protocol';

interface Props {
  /** Everything but the working time, which runs from `started`. */
  protocol: Omit<Protocol, 'seconds'>;
  started: number;
  onNew(): void;
}

/**
 * The Protokoll at the end of the worksheet (design/layout.md § Protokoll): working time, results
 * checked, a row per station; copied as text for a teacher.
 */
export function ProtocolView({ protocol, started, onNew }: Props) {
  const t = useLearnT();
  const [now, setNow] = useState(Date.now);
  const [copied, setCopied] = useState(false);
  /** The text, shown where the clipboard cannot be written. */
  const [fallback, setFallback] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const full: Protocol = { ...protocol, seconds: Math.max(0, (now - started) / 1000) };
  const copy = () => {
    const text = protocolText(full, t);
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      },
      () => setFallback(text),
    );
  };

  return (
    <section className="learn-protocol" aria-labelledby="protocol-title">
      <h2 className="learn-part" id="protocol-title">
        {t('protocol')}
      </h2>
      <p>
        {t('protocol.time', { time: clock(full.seconds) })}
        <br />
        {t('protocol.checked', { checked: String(full.checked), right: String(full.right) })}
      </p>
      <div className="learn-scroll">
        <table>
          <thead>
            <tr>
              <th>{t('protocol.station')}</th>
              <th>{t('protocol.status')}</th>
              <th className="learn-number">{t('protocol.tries')}</th>
              <th className="learn-number">{t('protocol.hints')}</th>
              <th className="learn-number">{t('protocol.warnings')}</th>
            </tr>
          </thead>
          <tbody>
            {full.rows.map((row) => (
              <tr key={row.number}>
                <td>
                  {row.number} · {row.title.replace(/\$/g, '')}
                </td>
                <td>{t(`protocol.status.${row.status}`)}</td>
                <td className="learn-number">{row.tries}</td>
                <td className="learn-number">{row.hints}</td>
                <td className="learn-number">{row.warnings}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="learn-row">
        <button onClick={copy}>{copied ? t('protocol.copied') : t('protocol.copy')}</button>
        <button className="learn-primary" onClick={onNew}>
          {t('newTask')}
        </button>
      </div>
      {fallback && <pre className="learn-protocol-text">{fallback}</pre>}
    </section>
  );
}
