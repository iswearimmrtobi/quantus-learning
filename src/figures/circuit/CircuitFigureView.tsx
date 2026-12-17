import type { ReactNode } from 'react';
import type { Aids } from '../../settings';
import { useLearnT } from '../../texts';
import { FigureTools } from './FigureTools';
import { LearnCircuit } from './LearnCircuit';
import type { CircuitFigureState } from './useCircuitFigure';

interface Props {
  state: CircuitFigureState;
  /** What the figure expects now, under it. */
  caption: ReactNode;
  aids: Aids;
  language: string;
  /** A27: the station that draws the circuit opened. */
  onDraw(): void;
  /** The info card a frame's label links, opened. */
  onCard(id: string): void;
}

/**
 * The circuit figure beside the task card: its tools and "Ausprobieren" above it, the circuit with
 * the learner's marks, and its caption; from level 3, until the learner has drawn the circuit, the
 * way to draw it.
 */
export function CircuitFigureView({ state, caption, aids, language, onDraw, onCard }: Props) {
  const t = useLearnT();
  const { marks, figure, view } = state;
  const { trying, setTrying, changes, apart, frame } = view;
  return (
    <div className={trying ? 'learn-circuit trying' : 'learn-circuit'} ref={view.setFigureBox}>
      {view.toDraw ? (
        <div className="learn-figure-hidden">
          <p className="learn-muted">{t('draw.first')}</p>
          <button type="button" className="learn-primary" onClick={() => (onDraw(), view.openDrawing())}>
            {t('draw.open')}
          </button>
        </div>
      ) : (
        <>
          <div className="learn-figure-bar">
            {trying ? (
              <>
                <span className="learn-muted learn-try-hint" title={t('try.hint')}>
                  {t('try.hint')}
                </span>
                <button type="button" onClick={() => setTrying(view.shown)}>
                  {t('try.reset')}
                </button>
                <button type="button" className="learn-primary" onClick={() => setTrying(null)}>
                  {t('try.done')}
                </button>
              </>
            ) : (
              <>
                {!changes && <FigureTools tools={marks.tools} tool={marks.tool} onTool={marks.setTool} />}
                {view.offerTry && (
                  <button
                    type="button"
                    className="learn-try"
                    disabled={!view.canTry}
                    title={view.canTry ? undefined : t('try.later')}
                    onClick={() => (setTrying(view.shown), marks.setTool(null), state.reset())}
                  >
                    {t('try.start')}
                  </button>
                )}
              </>
            )}
          </div>
          <LearnCircuit
            elements={view.elementsShown}
            // Only the worksheet's own parts change, such as a flipped arrow; a model stays as
            // chosen, and a change shown is not the task's. Tried out, the copy changes.
            onChange={view.onChange}
            editable={trying !== null}
            incomplete={view.incomplete}
            values={apart}
            marked={trying ? undefined : changes ? changes.map((c) => c.part) : marks.drawing.tapped ? [marks.drawing.tapped] : undefined}
            aids={apart ? aids : marks.aids}
            language={language}
            onSolved={view.solved}
            frameSize={view.figureSize}
            partNames={view.shownNames}
            learner={apart ? undefined : marks.learner}
            drawing={apart ? undefined : marks.drawn}
            wrong={marks.wrong}
            advice={apart ? undefined : marks.advice}
            taps={apart ? undefined : marks.taps}
            draw={!apart && marks.tool ? { tool: marks.tool, onStroke: marks.onStroke } : undefined}
            frames={trying ? view.frames.map((f) => ({ ...f, members: f.members.filter((id) => trying.some((e) => e.id === id)) })) : view.frames}
            onTapFrame={(tapped) => {
              view.setFrame(tapped);
              const linked = figure?.frameCards?.[tapped.id];
              if (linked) onCard(linked);
            }}
            caption={trying ? t('try.caption') : frame ? t('frame.tapped', { label: frame.label }) : changes ? t(view.slider ? 'explore.caption' : 'preview.caption') : caption}
          />
        </>
      )}
    </div>
  );
}
