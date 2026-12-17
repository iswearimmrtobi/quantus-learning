import type { Tool } from '../../worksheet/gestures';
import { useLearnT } from '../../texts';

interface Props {
  tools: Tool[];
  tool: Tool | null;
  onTool(tool: Tool | null): void;
}

/** Each tool's symbol: on a phone the tools are their symbols, the chosen one with its name too. */
const SYMBOLS: Record<Tool, string> = { current: 'I→', voltage: 'U', junction: '●', loop: '⟲', erase: '⌫' };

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
            <span className="learn-tool-symbol" aria-hidden="true">
              {SYMBOLS[each]}
            </span>
            <span className="learn-tool-name">{t(`tool.${each}`)}</span>
          </button>
        ))}
      </span>
      <span className="learn-muted">{t(tool ? `tool.${tool}.hint` : 'tool.none')}</span>
    </div>
  );
}
