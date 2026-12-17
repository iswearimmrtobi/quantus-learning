import { useEffect, useState } from 'react';
import { CircuitPicture } from '@quantus/circuit/picture';
import { useT } from '@quantus/i18n';
import { Katex } from '@quantus/components/Katex';
import { linkedTopic } from '../book/linked';
import { quickAnswers, type QuickAnswer } from '../book/quickKey';
import { Rich } from '../Rich';
import { useSubject, useSubjects, type Subject } from '../subjects';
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
  /** The subject of the task: the topics its sheets link are found in its book (and the others'). */
  subject?: Subject;
}

/**
 * The answer key of a task on `level`: each station's solution, part by part in an exam; then the
 * answers of the quick checks in the topics of the book its sheets link.
 */
export function AnswerKeyView({ drawn, level, group, onReady, subject }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const { language } = useT();
  const [keys, setKeys] = useState<KeyRow[][] | null>(null);
  const [quick, setQuick] = useState<QuickAnswer[]>([]);
  const subjects = useSubjects();
  const shown = useSubject();
  useEffect(() => {
    let current = true;
    setKeys(null);
    // The quick checks of the topics the sheets link, once for the whole task.
    const refs = [...new Set(drawn.sheets.flatMap((sheet) => sheet.worksheet.topics ?? []))];
    const topics = refs.flatMap((ref) => linkedTopic(ref, subject ?? shown, subjects) ?? []);
    void Promise.all([Promise.all(drawn.sheets.map((sheet) => answerKey(sheet.worksheet, level, language))), quickAnswers(topics, language)]).then(
      ([found, answers]) => current && (setQuick(answers), setKeys(found)),
    );
    return () => {
      current = false;
    };
  }, [drawn, level, language, subject, shown, subjects]);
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
      {keys && quick.length > 0 && (
        <section className="learn-teacher-quick">
          <h4>{t('teacher.key.quick')}</h4>
          <table>
            <tbody>
              {quick.map((answer, k) => (
                <tr key={k}>
                  <td>
                    <b>{answer.topic}</b>
                    <br />
                    <Rich text={answer.question} />
                  </td>
                  <td>
                    {answer.value && <Katex latex={answer.value} />}
                    {answer.options && (
                      <ul className="learn-teacher-items">
                        {answer.options.map((option, i) => (
                          <li key={i}>
                            <Rich text={option} />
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
      )}
    </div>
  );
}
