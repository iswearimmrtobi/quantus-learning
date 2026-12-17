import { useMemo, useRef, useState } from 'react';
import { Rich } from '../Rich';
import { useCopy } from '../ShareLink';
import { levelText, type Subject } from '../subjects';
import { useLearnT, useLocalized } from '../texts';
import { clock, type ProtocolRow } from '../worksheet/protocol';
import { findResults } from './resultCode';
import { groupCsv, groupResults, hardest, rowPoints, stationSummaries, type ResultGroup } from './results';

/** A station's status in a cell, as one sign; the legend says what each means. */
const SIGN: Record<ProtocolRow['status'], string> = { solved: '✓', shown: '◐', started: '✗', open: '–', locked: '–', optional: '·', skipped: '▭' };
const LEGEND: ProtocolRow['status'][] = ['solved', 'shown', 'started', 'open', 'optional', 'skipped'];

/**
 * "Ergebnisse" (`#/teacher/results`): the teacher pastes what learners sent (mails, a chat, a
 * list) and gets a table per task, a row per learner, a column per station or part, with what the
 * class found hardest. Everything stays in the page: nothing is saved or sent.
 */
export function ResultsPage({ subjects }: { subjects: Subject[] }) {
  const t = useLearnT();
  const [text, setText] = useState('');
  const found = useMemo(() => findResults(text), [text]);
  const groups = useMemo(() => groupResults(found, subjects), [found, subjects]);
  const edited = found.filter((f) => !f.intact).length;

  return (
    <div className="learn-teacher-results">
      <p className="learn-muted">{t('results.intro')}</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} spellCheck={false} placeholder={t('results.paste')} aria-label={t('results.paste')} />
      <p aria-live="polite">
        {text.trim() ? t('results.found', { n: String(found.length), groups: String(groups.length) }) : t('results.none')}
        {edited > 0 && <span className="learn-results-warn"> {t('results.edited', { n: String(edited) })}</span>}
      </p>
      {groups.map((group) => (
        <GroupTable key={group.key} group={group} subjects={subjects} />
      ))}
      {found.length > 0 && (
        <p className="learn-muted learn-results-legend">
          {LEGEND.map((status) => (
            <span key={status}>
              {SIGN[status]} {t(`protocol.status.${status}`)}
            </span>
          ))}
        </p>
      )}
      <p className="learn-muted">{t('results.check')}</p>
    </div>
  );
}

function GroupTable({ group, subjects }: { group: ResultGroup; subjects: Subject[] }) {
  const t = useLearnT();
  const local = useLocalized();
  const [copied, copy] = useCopy(useRef<HTMLInputElement>(null));
  const subject = subjects.find((s) => s.id === group.task.subject);
  const lesson = group.task.kind === 'lesson';
  const title = group.remade ? local(group.remade.title) : `${group.task.subject} · ${group.task.id}`;
  const level = subject ? local(levelText(subject, group.task.level).name) : String(group.task.level);
  const n = group.rows.length;
  const summaries = lesson ? stationSummaries(group) : [];
  const worst = lesson ? hardest(summaries, n) : [];
  const stationTitle = (k: number) => {
    const named = group.remade?.stations?.[k];
    return named ? local(named) : t('results.station', { n: String(k + 1) });
  };
  const width = lesson ? summaries.length : (group.rows[0].found.result.parts?.length ?? 0);
  const partMax = (k: number) => group.remade?.parts?.[k]?.max;
  const csv = () => groupCsv(group, (status) => t(`protocol.status.${status as ProtocolRow['status']}`));

  return (
    <section className="learn-results-group">
      <h2>
        {title}{' '}
        <span className="learn-muted">
          {group.remade?.variant && <>· {local(group.remade.variant)} </>}· {level} · {t('results.rows', { n: String(n) })}
        </span>
      </h2>
      {!group.remade && <p className="learn-results-warn">{t('results.unknown')}</p>}
      <div className="learn-scroll">
        <table className="learn-results-table">
          <thead>
            <tr>
              <th>{t('results.name')}</th>
              <th>{t('teacher.seed')}</th>
              {lesson && <th className="learn-results-num">{t('results.time')}</th>}
              {Array.from({ length: width }, (_, k) =>
                lesson ? (
                  <th key={k} className="learn-results-num" title={stationTitle(k)}>
                    {k + 1}
                  </th>
                ) : (
                  <th key={k} className="learn-results-num">
                    {group.rows[0].found.result.parts![k].letter})
                  </th>
                ),
              )}
              <th className="learn-results-num">{lesson ? t('results.solved') : t('exam.protocol.points')}</th>
            </tr>
          </thead>
          <tbody>
            {group.rows.map(({ found, changed }) => {
              const { result } = found;
              const points = lesson ? null : rowPoints(found);
              return (
                <tr key={found.code} className={found.intact ? undefined : 'learn-results-edited'}>
                  <td>
                    {result.name || <span className="learn-muted">{t('results.noName')}</span>}
                    {!found.intact && <span className="learn-results-flag">{t('results.flag.edited')}</span>}
                    {result.mode && (
                      <span className="learn-results-flag" title={t(`results.mode.${result.mode}.hint`)}>
                        {t(`results.mode.${result.mode}`)}
                      </span>
                    )}
                    {changed && <span className="learn-results-flag">{t('results.flag.changed')}</span>}
                  </td>
                  <td>{result.task.seed}</td>
                  {lesson && <td className="learn-results-num">{result.seconds === undefined ? '' : clock(result.seconds)}</td>}
                  {lesson
                    ? result.stations!.map((s, k) => (
                        <td
                          key={k}
                          className={`learn-results-num learn-results-${s.status}`}
                          title={`${stationTitle(k)}: ${t(`protocol.status.${s.status}`)} · ${t('protocol.tries')} ${s.tries} · ${t('protocol.hints')} ${s.hints}`}
                        >
                          {SIGN[s.status]}
                          {(s.tries > 0 || s.hints > 0) && (
                            <small>
                              {' '}
                              {s.tries}/{s.hints}
                            </small>
                          )}
                        </td>
                      ))
                    : points!.parts.map((p, k) => (
                        <td key={k} className="learn-results-num">
                          {p}
                          {partMax(k) !== undefined && <small> / {partMax(k)}</small>}
                        </td>
                      ))}
                  <td className="learn-results-num">
                    <b>{lesson ? `${result.stations!.filter((s) => s.status === 'solved').length} / ${width}` : points!.total}</b>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={lesson ? 3 : 2}>{lesson ? t('results.summary.solved') : t('results.summary.average')}</th>
              {lesson
                ? summaries.map((s, k) => (
                    <td key={k} className={`learn-results-num${worst.includes(k) ? ' learn-results-hard' : ''}`} title={stationTitle(k)}>
                      {s.solved}/{n}
                    </td>
                  ))
                : Array.from({ length: width }, (_, k) => (
                    <td key={k} className="learn-results-num">
                      {(group.rows.reduce((sum, row) => sum + rowPoints(row.found).parts[k], 0) / n).toFixed(1)}
                    </td>
                  ))}
              <td />
            </tr>
            {lesson && (
              <tr>
                <th colSpan={3}>{t('results.summary.help')}</th>
                {summaries.map((s, k) => (
                  <td key={k} className="learn-results-num" title={stationTitle(k)}>
                    {s.tries.toFixed(1)}/{s.hints.toFixed(1)}
                  </td>
                ))}
                <td />
              </tr>
            )}
          </tfoot>
        </table>
      </div>
      {worst.length > 0 && (
        <p>
          <b>{t('results.hardest')}</b>{' '}
          {worst.map((k, i) => (
            <span key={k}>
              {i > 0 && ', '}
              {k + 1} <Rich text={stationTitle(k)} />
            </span>
          ))}
        </p>
      )}
      {lesson && group.remade?.stations && (
        <details className="learn-results-stations">
          <summary>{t('results.stations')}</summary>
          <ol>
            {group.remade.stations.map((station, k) => (
              <li key={k}>
                <Rich text={station ? local(station) : '–'} />
              </li>
            ))}
          </ol>
        </details>
      )}
      <div className="learn-row">
        <button type="button" onClick={() => void copy(csv())}>
          {copied ? t('protocol.copied') : t('results.csv')}
        </button>
      </div>
    </section>
  );
}
