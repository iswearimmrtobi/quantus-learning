import { useEffect, useState } from 'react';
import { CircuitPicture } from '@quantus/circuit/picture';
import { useT } from '@quantus/i18n';
import { Katex } from '@quantus/components/Katex';
import { Rich } from '../Rich';
import type { Level } from '../settings';
import { useLearnT, useLocalized } from '../texts';
import { answerKey, type KeyRow } from './answerKey';
import { rightFigure, type Drawn } from './task';
import { FigureView } from './TaskCard';

interface Props {
  drawn: Drawn;
  level: Level;
  /** The group of a class set, `A`, `B` …: in its heading. */
  group?: string;
  /** Called once the key is worked out. */
  onReady?(): void;
}

/** The answer key of a task on `level`: each station's solution, part by part in an exam. */
export function AnswerKeyView({ drawn, level, group, onReady }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const { language } = useT();
  const [keys, setKeys] = useState<KeyRow[][] | null>(null);
  useEffect(() => {
    let current = true;
    setKeys(null);
    void Promise.all(drawn.sheets.map((sheet) => answerKey(sheet.worksheet, level, language))).then((found) => current && setKeys(found));
    return () => {
      current = false;
    };
  }, [drawn, level, language]);
  useEffect(() => {
    if (keys) onReady?.();
  }, [keys]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="learn-teacher-key">
      <h3>
        {group && <span className="learn-teacher-group">{t('teacher.group', { group })}</span>}
        {t('teacher.key')}: {local(drawn.title)}
      </h3>
      {!keys && <p className="learn-muted">{t('teacher.key.working')}</p>}
      {keys &&
        drawn.sheets.map((sheet, index) => (
          <section key={sheet.letter ?? index}>
            {sheet.letter && <h4>{sheet.letter})</h4>}
            <FigureView figure={rightFigure(sheet.worksheet, level)} alt={t('teacher.key.circuit')} />
            <table>
              <tbody>
                {keys[index].map((row) => (
                  <tr key={row.number}>
                    <td>{row.number}</td>
                    <td>
                      <b>
                        <Rich text={local(row.title)} />
                      </b>
                      <br />
                      <Rich text={local(row.solution)} />
                      {row.example && <CircuitPicture className="learn-teacher-figure" elements={row.example} theme="export" alt={local(row.title)} />}
                    </td>
                    <td>
                      {row.value && <Katex latex={row.value} />}
                      {row.items && (
                        <ul className="learn-teacher-items">
                          {row.items.map((item, k) => (
                            <li key={k}>
                              <Rich text={local(item)} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
    </div>
  );
}
