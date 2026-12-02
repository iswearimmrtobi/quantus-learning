import { useEffect, useMemo, useState } from 'react';
import { api, type Kirchhoff } from '@quantus/api';
import { CircuitEditor } from '@quantus/circuit/CircuitEditor';
import { IDEAL_FIELDS, SHOWN, toKirchhoffRequest, type EditorElement, type EditorKind, type Shown } from '@quantus/circuit/model';
import { InFigure } from './InFigure';
import { Rich } from './Rich';
import { useLearnT, useLocalized } from './texts';
import type { Requirement } from './worksheet/model';

interface Props {
  elements: EditorElement[];
  onChange(next: EditorElement[]): void;
  palette: EditorKind[];
  requirements: Requirement[];
  /** The values at the parts, as with the working on in the settings. */
  values: boolean;
  onClose(): void;
}

/**
 * A15: the full Quantus editor in the figure's place, with its palette, to build a circuit to the task's
 * requirements. The values at the parts show only with the working on: the learner works them out.
 */
export function BuildEditor({ elements, onChange, palette, requirements, values, onClose }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const [shown, setShown] = useState<Shown>(SHOWN);
  const [solution, setSolution] = useState<Kirchhoff | null>(null);
  const request = useMemo(() => toKirchhoffRequest(elements), [elements]);

  useEffect(() => {
    if (!values) return;
    let current = true;
    const timer = window.setTimeout(() => {
      api.solveKirchhoff(request).then(
        (solved) => current && setSolution(solved.error ? null : solved),
        () => current && setSolution(null),
      );
    }, 120);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [request, values]);

  return (
    <InFigure id="build-title" title={t('build.title')} onClose={onClose}>
      <ul className="learn-requirements">
        {requirements.map((requirement, index) => (
          <li key={index}>
            <Rich text={local(requirement.text)} />
          </li>
        ))}
      </ul>
      <p className="learn-muted">{t('build.help')}</p>
      <div className="learn-circuit learn-build-editor">
        <CircuitEditor
          elements={elements}
          onChange={onChange}
          palette={palette}
          fields={IDEAL_FIELDS}
          results={values ? solution?.elements : undefined}
          shown={shown}
          onShownChange={setShown}
          hide={{ shown: !values }}
        />
      </div>
    </InFigure>
  );
}
