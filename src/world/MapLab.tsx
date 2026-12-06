import { useMemo, useState } from 'react';
import { newSeed } from '@sdk/random';
import { PackProblems } from '../packs/PackProblems';
import type { Subject } from '../subjects';
import { useLearnT } from '../texts';
import { problems } from './check';
import { ExamCard } from './ExamCard';
import { depthOrder, fakeWorld } from './fake';
import { WORLD_STYLES, type WorldStyle } from './scene';
import { makeScene } from './styles/index';
import { WorldMap, type Place } from './WorldMap';

/**
 * The Map lab (debug mode): a world of made-up topics drawn by the map generator, its seed, how
 * many topics, exams and milestones it has, how many topics are done and its style set by hand.
 * The topics open nothing; one chosen shows where the generator put it.
 */
export function MapLab({ subject }: { subject: Subject }) {
  const t = useLearnT();
  const [seed, setSeed] = useState(newSeed);
  const [topics, setTopics] = useState(13);
  const [exams, setExams] = useState(1);
  const [milestones, setMilestones] = useState(2);
  const [doneCount, setDoneCount] = useState(0);
  const [style, setStyle] = useState<WorldStyle>(subject.world);
  const [chosen, setChosen] = useState<string>();
  const [chosenExam, setChosenExam] = useState<string>();
  const chooseTopic = (family: string | undefined) => (setChosen(family), family && setChosenExam(undefined));
  const chooseExam = (id: string | undefined) => (setChosenExam(id), id && setChosen(undefined));

  const input = useMemo(() => fakeWorld({ seed, topics, exams, milestones }), [seed, topics, exams, milestones]);
  const scene = useMemo(() => makeScene(style, input), [style, input]);
  const found = useMemo(() => problems(scene), [scene]);
  const done = useMemo(() => new Set(depthOrder(input).slice(0, doneCount)), [input, doneCount]);
  const waiting = (family: string) => (input.buildsOn[family] ?? []).filter((b) => !done.has(b));
  const places: Place[] = input.families.map((family) => ({
    family,
    title: family,
    state: done.has(family) ? 'done' : waiting(family).length ? 'waiting' : 'open',
    stars: done.has(family) ? 3 : 0,
  }));
  const player = depthOrder(input).find((family) => !done.has(family) && !waiting(family).length);
  const node = chosen ? scene.world.nodes.find((n) => n.family === chosen) : undefined;
  const exam = input.exams.find((e) => e.id === chosenExam);

  const slider = (label: string, value: number, set: (n: number) => void, min: number, max: number) => (
    <label className="learn-maplab-slider">
      <span>
        {label} <strong>{value}</strong>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );

  return (
    <nav className="learn-start learn-start-world" aria-label={t('maplab')}>
      <h1 className="learn-sr-only">{t('maplab')}</h1>
      <PackProblems debug />
      <div className="learn-world-stage">
        <WorldMap
          subject="map-lab"
          scene={scene}
          places={places}
          castles={input.exams.map((e) => ({ id: e.id, title: e.id, waiting: e.families.filter((f) => !done.has(f)) }))}
          chosen={chosen}
          onChoose={chooseTopic}
          chosenExam={chosenExam}
          onChooseExam={chooseExam}
          examCard={
            exam && (
              <ExamCard
                title={exam.id}
                topics={exam.families.map((family) => ({ family, title: family, done: done.has(family) }))}
                href="#/map-lab"
                onChooseTopic={chooseTopic}
                onClose={() => setChosenExam(undefined)}
              />
            )
          }
          player={player}
          game
          card={
            node && (
              <section className="learn-panel learn-topic">
                <div className="learn-topic-meta">
                  <span className="learn-label">{node.family}</span>
                  <button type="button" className="learn-plain learn-topic-close" onClick={() => setChosen(undefined)} aria-label={t('close')} title={t('close')}>
                    ×
                  </button>
                </div>
                <p className="learn-muted">
                  {t('maplab.buildsOn')}: {(input.buildsOn[node.family] ?? []).join(', ') || '–'}
                  <br />
                  {t('maplab.row')} {node.row} · {t('maplab.region')} {node.region}
                  {scene.world.regions[node.region]?.group ? ` (${scene.world.regions[node.region].group})` : ''}
                  <br />x {Math.round(node.x)}, y {Math.round(node.y)}
                </p>
              </section>
            )
          }
          groupTitle={(group) => group}
          marks={found}
        />
        <aside className="learn-maplab-panel">
          <p className="learn-muted">{t('maplab.intro')}</p>
          <label className="learn-maplab-seed">
            <span>{t('maplab.seed')}</span>
            <input value={seed} onChange={(e) => setSeed(e.target.value)} spellCheck={false} />
            <button type="button" onClick={() => setSeed(newSeed())}>
              {t('maplab.new')}
            </button>
          </label>
          {slider(t('maplab.topics'), topics, (n) => (setTopics(n), setDoneCount(Math.min(doneCount, n))), 1, 40)}
          {slider(t('maplab.exams'), exams, setExams, 0, 5)}
          {slider(t('maplab.milestones'), milestones, setMilestones, 0, 4)}
          {slider(t('maplab.done'), doneCount, setDoneCount, 0, topics)}
          <label className="learn-maplab-slider">
            <span>{t('map.style')}</span>
            <select value={style} onChange={(e) => setStyle(e.target.value as WorldStyle)}>
              {WORLD_STYLES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <p className={found.length ? 'learn-maplab-problems learn-is-bad' : 'learn-maplab-problems'} title={found.map((p) => `${p.kind}: ${p.what}`).join('\n')}>
            {t('maplab.problems')}: <strong>{found.length}</strong>
          </p>
        </aside>
      </div>
    </nav>
  );
}
