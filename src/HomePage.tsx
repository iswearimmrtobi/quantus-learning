import { useMemo } from 'react';
import { badges, levelOf, points, stars } from './game';
import { Bar } from './LessonList';
import { PackProblems } from './packs/PackProblems';
import { subjectProgress, useProgress, type Progress } from './progress';
import { routeHash } from './route';
import { introductionOf, type Subject } from './subjects';
import { useLearnT, useLocalized } from './texts';
import { examWaitsFor, familiesDone, waitsFor } from './worksheet/families';
import { sceneOf } from './world/bake';
import { pageOfFamily, pagesOf } from './world/pages';
import type { Scene } from './world/scene';
import { WorldArt } from './world/WorldMap';

/**
 * The site's start page: a card per subject, with how far the learner is in it. In game mode each
 * card shows the subject's world in small, with its level, stars and badges, and above the cards
 * the learner's level over all subjects.
 */
export function HomePage({ subjects, game, debug }: { subjects: Subject[]; game: boolean; debug: boolean }) {
  const t = useLearnT();
  return (
    <nav className="learn-start" aria-label={t('home.subjects')}>
      <PackProblems debug={debug} />
      <div className="learn-start-scroll">
        <header className="learn-start-lead">
          <h1>{t('title')}</h1>
          <p>{t('home.intro')}</p>
        </header>
        {game && <Player subjects={subjects} />}
        <ul className={game ? 'learn-card-grid learn-home-subjects learn-is-game' : 'learn-card-grid learn-home-subjects'}>
          {subjects.map((subject) => (
            <li key={subject.id}>
              <SubjectCard subject={subject} game={game} />
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

/** What the learner has earned in `subject`, read from its progress. */
function earnedIn(progress: Progress, subject: Subject) {
  const earned = points(progress);
  const all = badges({ progress, introduction: introductionOf(subject), worksheets: subject.worksheets, milestones: subject.milestones });
  return {
    points: earned,
    level: levelOf(earned).level,
    stars: subject.worksheets.reduce((sum, w) => sum + stars(progress.lessons[w.id]), 0),
    starsOf: 3 * subject.worksheets.length,
    badges: all.filter((b) => b.earned).length,
    badgesOf: all.length,
  };
}

/** The learner over all subjects: a level from all the points, the stars and badges together. */
function Player({ subjects }: { subjects: Subject[] }) {
  const t = useLearnT();
  const progress = useProgress();
  const each = subjects.map((subject) => earnedIn(subjectProgress(progress, subject.id), subject));
  const sum = (key: keyof (typeof each)[number]) => each.reduce((total, e) => total + e[key], 0);
  const earned = sum('points');
  const { level, from, to } = levelOf(earned);
  return (
    <section className="learn-panel learn-home-player" aria-label={t('home.player')}>
      <div className="learn-home-player-level">
        <Bar done={earned - from} total={to - from} tone="amber" label={t('game.level', { n: String(level) })} value={t('game.pointsOf', { points: String(earned), to: String(to) })} />
        <span className="learn-muted learn-game-level-next">{t('game.toNext', { left: String(to - earned), next: String(level + 1) })}</span>
      </div>
      <Tally sign="★" n={sum('stars')} of={sum('starsOf')} label={t('home.stars', { n: String(sum('stars')), of: String(sum('starsOf')) })} />
      <Tally sign="🏅" n={sum('badges')} of={sum('badgesOf')} label={t('home.badges', { n: String(sum('badges')), of: String(sum('badgesOf')) })} />
    </section>
  );
}

/** A count with its sign, of how many there are. */
function Tally({ sign, n, of, label }: { sign: string; n: number; of: number; label: string }) {
  return (
    <span className="learn-home-tally" role="img" aria-label={label} title={label}>
      <span className="learn-home-tally-sign" aria-hidden="true">
        {sign}
      </span>
      <strong>{n}</strong>
      <span className="learn-muted">/ {of}</span>
    </span>
  );
}

function SubjectCard({ subject, game }: { subject: Subject; game: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress(subject.id);
  const done = familiesDone(progress, subject.worksheets);
  const total = subject.worksheets.length;
  const earned = game ? earnedIn(progress, subject) : undefined;
  return (
    <a href={routeHash({ kind: 'lessons', subject: subject.id })} className="learn-card">
      {game && <WorldPreview subject={subject} done={done} />}
      <span className="learn-card-title">{local(subject.title)}</span>
      <span className="learn-card-note">{local(subject.intro)}</span>
      {earned && (
        <span className="learn-home-earned">
          <span className="learn-pill">{t('game.level', { n: String(earned.level) })}</span>
          <Tally sign="★" n={earned.stars} of={earned.starsOf} label={t('home.stars', { n: String(earned.stars), of: String(earned.starsOf) })} />
          <Tally sign="🏅" n={earned.badges} of={earned.badgesOf} label={t('home.badges', { n: String(earned.badges), of: String(earned.badgesOf) })} />
        </span>
      )}
      <span className="learn-home-progress">
        <Bar done={done.size} total={total} label={t('home.topics', { done: String(done.size), total: String(total) })} />
      </span>
    </a>
  );
}

/** The preview's shape, as wide as the card over its height. */
const PREVIEW_ASPECT = 2.2;

/**
 * What the preview shows of a world: its topics and exams with room around them, widened or made
 * taller to the preview's shape about their middle, and kept within the world.
 */
function frameOf({ world, box }: Scene): { x: number; y: number; width: number; height: number } {
  const points = [...world.nodes, ...world.exams];
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const pad = 0.1 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 400);
  const [x0, x1, y0, y1] = [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...ys) - pad, Math.max(...ys) + pad];
  let [width, height] = [x1 - x0, y1 - y0];
  if (width / height < PREVIEW_ASPECT) width = height * PREVIEW_ASPECT;
  else height = width / PREVIEW_ASPECT;
  const fit = (middle: number, size: number, from: number, room: number) => (size >= room ? from + (room - size) / 2 : Math.max(from, Math.min(from + room - size, middle - size / 2)));
  return { x: fit((x0 + x1) / 2, width, box.x, box.width), y: fit((y0 + y1) / 2, height, box.y, box.height), width, height };
}

const frame = (scene: Scene) => {
  const { x, y, width, height } = frameOf(scene);
  return `${x} ${y} ${width} ${height}`;
};

/**
 * A subject's world in small, as its map draws it (the walks drawn on from what is done), with a
 * dot for each topic: done, offered or waiting, and its exams shut or open. Of a map in pages, the
 * page of the first topic not done. Only a picture: the card is the link.
 */
function WorldPreview({ subject, done }: { subject: Subject; done: Set<string> }) {
  const page = pageOfFamily(pagesOf(subject), subject.worksheets.find((w) => !done.has(w.family))?.family);
  const scene = useMemo(() => sceneOf(subject, subject.world, page), [subject, page]);
  const { world } = scene;
  const r = frameOf(scene).height / 30;
  const castles = subject.exams.map((e) => ({ id: e.id, title: '', waiting: examWaitsFor(e.families, done, subject.worksheets) }));
  const stateOf = (family: string) => (done.has(family) ? 'done' : waitsFor(family, done, subject.worksheets, subject.buildsOn).length ? 'waiting' : 'open');
  return (
    <span className={`learn-world learn-world-${scene.style} learn-home-world`} aria-hidden="true">
      {/* Still, as a map being moved: its animations rest. */}
      <span className="learn-world-view learn-is-moving">
        <svg className="learn-world-art" viewBox={frame(scene)} preserveAspectRatio="xMidYMid slice">
          <WorldArt scene={scene} done={(family) => done.has(family)} castles={castles} groupTitle={() => ''} />
          {world.nodes.map((n) => (
            <circle key={n.family} className={`learn-home-dot learn-is-${stateOf(n.family)}`} cx={n.x} cy={n.y} r={r} />
          ))}
        </svg>
      </span>
    </span>
  );
}
