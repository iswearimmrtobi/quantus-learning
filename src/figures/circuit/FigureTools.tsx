import type { Tool } from '../../worksheet/gestures';
import { useLearnT } from '../../texts';

interface Props {
  tools: Tool[];
  tool: Tool | null;
  onTool(tool: Tool | null): void;
}

/**
 * The tools over the figure that draw the learner's marks: current and voltage arrows, junctions
 * and loops. One is chosen at a time; chosen again, it is put down and the figure is only looked at.
 */
export function FigureTools({ tools, tool, onTool }: Props) {
  const t = useLearnT();
  if (!tools.length) return null;
  return (
    <div className="learn-figure-tools">
      <span className="learn-options chips" role="toolbar" aria-label={t('tool')}>
        {tools.map((each) => (
          <button
            key={each}
            type="button"
            className={`learn-tool-${each}${tool === each ? ' chosen' : ''}`}
            aria-pressed={tool === each}
            onClick={() => onTool(tool === each ? null : each)}
          >
            {t(`tool.${each}`)}
          </button>
        ))}
      </span>
      <span className="learn-muted">{t(tool ? `tool.${tool}.hint` : 'tool.none')}</span>
    </div>
  );
}
