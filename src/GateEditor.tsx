import { useMemo, useState } from 'react';
import type { LogicPart, PaletteKind } from '@quantus/logic/circuit';
import { numberNets, toNetlist } from '@quantus/logic/circuit';
import { LogicEditor } from '@quantus/logic/LogicEditor';
import { simulate } from '@quantus/logic/simulate';
import { SYMBOLS } from './figures/logic/LogicPicture';
import { InFigure } from './InFigure';
import { useLearnT } from './texts';

interface Props {
  parts: LogicPart[];
  onChange(parts: LogicPart[]): void;
  palette: PaletteKind[];
  /** What the task allows, said above the editor. */
  limits: string;
  onClose(): void;
}

/**
 * A34: the Quantus logic editor in the figure's place, with the task's gates; the switches are
 * tapped to try the circuit, the nets showing their values.
 */
export function GateEditor({ parts, onChange, palette, limits, onClose }: Props) {
  const t = useLearnT();
  const [switches, setSwitches] = useState<Map<string, boolean>>(new Map());
  const values = useMemo(() => {
    const netlist = toNetlist(parts, numberNets(parts));
    return netlist ? simulate(netlist, switches) : null;
  }, [parts, switches]);
  return (
    <InFigure id="gates-title" title={t('gates.title')} onClose={onClose}>
      <p className="learn-muted">{limits}</p>
      <div className="learn-circuit learn-build-editor">
        <LogicEditor
          parts={parts}
          onChange={onChange}
          symbols={SYMBOLS}
          palette={palette}
          values={values}
          switchValue={(name) => switches.get(name) ?? false}
          onToggle={(name) => setSwitches((s) => new Map(s).set(name, !(s.get(name) ?? false)))}
        />
      </div>
    </InFigure>
  );
}
