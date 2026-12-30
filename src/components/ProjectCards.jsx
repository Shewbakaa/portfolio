import React, { useCallback, useEffect, useMemo, useRef, useState, memo } from 'react';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import '../styles/ProjectCards.css';
import { useIsInView } from '../hooks/useIsInView';
import { SketchButton } from './SketchButton';
import { HairlineFigure } from './hairline/HairlineFigure';
import { makeWobble, seededRandom, sketchBox, sketchLine } from './sketch/sketchPaths';

import projectsData from '../assets/json/projects.json';
import { PROJECT_CARD_POSITIONS, PROJECT_STACKS } from './projectCardPositions';

// Loaded as soon as the canvas mounts; everything else loads when its card gets near.
const PRIORITY_IDS = [1, 18, 21];

const toDomId = (s) =>
  String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const parseDate = (d) => {
  if (!d) return 0;
  const t = new Date(d).getTime();
  return Number.isFinite(t) ? t : 0;
};

// Every project's `figure` names its Hairline figure and keys its manual position / DOM id.
const getCardPos = (p, i) => {
  const key = p?.figure;
  const manual = key ? PROJECT_CARD_POSITIONS[key] : null;
  if (manual) return manual;

  // Fallback: small manual-friendly layout near center
  const COLS = 4;
  const CARD_X = 330;
  const CARD_Y = 380;
  const START_X = 360;
  const START_Y = -260;
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return {
    left: START_X + col * CARD_X,
    top: START_Y + row * CARD_Y,
    rotate: (i % 3 - 1) * 1.5,
  };
};

// "2024-02-16" -> "Feb '24" (parsed by hand so timezones can't shift the month)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const formatCardDate = (d) => {
  const [y, m] = String(d || '').split('-').map(Number);
  if (!y || !m) return '';
  return `${MONTHS[m - 1]} '${String(y).slice(-2)}`;
};

gsap.registerPlugin(Draggable);

// Seeded hand-drawn strokes for a card's front: highlighter underline + pencil frame
const useCardSketch = (id) =>
  useMemo(() => {
    const wobble = makeWobble(seededRandom(id * 7919 + 13));
    return {
      underline: sketchLine(2, 6, 150 + wobble(30), 5, 4, wobble),
      frame: sketchBox(4, 4, 236, 182, 5, wobble),
      frameInner: sketchBox(6, 6, 232, 179, 6, wobble),
    };
  }, [id]);

// Where a stacked card sits: the top card, with the next two peeking out behind it
const getStackPos = (pile, depth) => {
  const layer = Math.min(depth, 2);
  return {
    left: pile.left + layer * 10,
    top: pile.top - layer * 12,
    rotate: pile.rotate + (layer === 0 ? 0 : layer === 1 ? 3.2 : -2.6),
  };
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// How far the top card of a pile must be swiped sideways to send it to the back
const SWIPE_THRESHOLD = 70;

/**
 * `pile` is null for featured cards. For stacked cards it is { depth, size, onSwipe }.
 * Only the top page (depth 0) is interactive: click flips it, a sideways swipe
 * cycles the pile (onSwipe(+1 | -1)), and any other drag springs back.
 */
const ProjectCard = memo(function ProjectCard({ p, pos, pile, flipped, onToggleFlip }) {
  const cardRef = useRef(null);
  const draggableRef = useRef(null);
  const toggleRef = useRef(onToggleFlip);
  toggleRef.current = onToggleFlip;
  const { left, top, rotate } = pos;
  const isPileTop = Boolean(pile && pile.depth === 0);
  const buried = Boolean(pile && pile.depth > 0);
  const pileRef = useRef(pile);
  pileRef.current = pile;
  const { inView, isNear } = useIsInView(cardRef);
  const sketch = useCardSketch(p.id);

  // Latches true the first time the card is near (or immediately for priority
  // cards) so its figure loads once and stays mounted.
  const [activated, setActivated] = useState(() => PRIORITY_IDS.includes(p.id));

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;

    // Drag with transforms so absolute left/top stay put. Draggable's onClick
    // only fires for a press without movement, so a drag never flips the page.
    draggableRef.current?.kill?.();
    const d = Draggable.create(el, {
      type: 'x,y',
      bounds: { minX: -2600, maxX: 2600, minY: -2600, maxY: 2600 },
      inertia: false,
      cursor: 'grab',
      activeCursor: 'grabbing',
      // GSAP defaults this to true; pressing a link shouldn't start a drag
      dragClickables: false,
      onPress(e) {
        e?.stopPropagation?.();
      },
      onDrag(e) {
        e?.stopPropagation?.();
      },
      onClick(e) {
        // Draggable still reports clicks on links/buttons; let those do their own thing
        if (e?.target?.closest?.('a, button')) return;
        toggleRef.current(p.id);
      },
      onDragEnd() {
        const pileNow = pileRef.current;
        if (!pileNow) return;
        // Pile pages never wander off: a long sideways swipe cycles, anything else springs back
        if (Math.abs(this.x) > SWIPE_THRESHOLD && Math.abs(this.x) > Math.abs(this.y)) {
          pileNow.onSwipe(this.x > 0 ? 1 : -1);
        } else {
          gsap.to(this.target, { x: 0, y: 0, duration: 0.35, ease: 'back.out(1.6)' });
        }
      },
    })[0];

    draggableRef.current = d;
    return () => {
      d?.kill?.();
      draggableRef.current = null;
    };
  }, [p.id]);

  // Only the top page of a pile can be grabbed
  useEffect(() => {
    const d = draggableRef.current;
    if (!d) return;
    if (buried) d.disable();
    else d.enable();
  }, [buried]);
  useEffect(() => {
    if (isNear) setActivated(true);
  }, [isNear]);

  // The figure walks its own tour only while the front is on screen and on top
  const hero = activated ? (
    <HairlineFigure name={p.figure} play={inView && !flipped && !buried} />
  ) : (
    <div className="project-card__placeholder" aria-hidden="true">
      <span className="project-card__placeholderShimmer" />
    </div>
  );

  const classes = [
    'project-card',
    flipped && 'project-card--flipped',
    pile && 'project-card--stacked',
    isPileTop && 'project-card--pileTop',
    buried && 'project-card--buried',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      ref={cardRef}
      id={`project-card-${toDomId(p.figure) || p.id}`}
      className={classes}
      style={{
        left,
        top,
        ['--pc-rot']: `${rotate}deg`,
        ...(pile && { zIndex: pile.size - pile.depth }),
      }}
      data-pid={p.id}
      aria-hidden={buried ? true : undefined}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      {/* Intro pop target: no CSS transform here, so GSAP's leftover inline transform is harmless */}
      <div className="project-card__pop">
        <div className="project-card__page">
          <div className="project-card__leaf">
            <span className="project-card__tape" aria-hidden="true" />

            {/* Front: the sketch */}
            <div className="project-card__face project-card__face--front" aria-hidden={flipped}>
              <span className="project-card__shadow" aria-hidden="true" />
              <div className="project-card__sheet">
                <h3 className={`project-card__title${p.title.length > 14 ? ' is-long' : ''}`}>{p.title}</h3>
                <svg className="project-card__underline" viewBox="0 0 160 10" aria-hidden="true">
                  <path d={sketch.underline} />
                </svg>

                <div className="project-card__frame">
                  <svg className="project-card__frameLines" viewBox="0 0 244 190" preserveAspectRatio="none" aria-hidden="true">
                    <path d={sketch.frame} />
                    <path d={sketch.frameInner} className="is-inner" />
                  </svg>
                  <div className="project-card__hero">{hero}</div>
                </div>

                {p.note ? <p className="project-card__note">{p.note}</p> : null}
                <span className="project-card__hint" aria-hidden="true">flip ↻</span>
                <span className="project-card__date">{formatCardDate(p.createdDate)}</span>
              </div>
            </div>

            {/* Back: the notes */}
            <div className="project-card__face project-card__face--back" aria-hidden={!flipped}>
              <span className="project-card__shadow" aria-hidden="true" />
              <div className="project-card__sheet">
                <h3 className="project-card__backTitle">{p.title}</h3>
                <p className="project-card__desc">{p.Desc}</p>
                <div className="project-card__links">
                  {/* Private repos have no `link`; unhosted ones have no `demo`; `demoLabel` renames the demo button */}
                  {p.link ? (
                    <SketchButton
                      className="project-card__link"
                      label="GitHub"
                      href={p.link}
                      seed={p.id * 31 + 1}
                      ariaLabel={`${p.title} on GitHub`}
                    />
                  ) : null}
                  {p.demo ? (
                    <SketchButton
                      className="project-card__link"
                      label={p.demoLabel || 'Live ↗'}
                      href={p.demo}
                      seed={p.id * 31 + 2}
                      hatchColor="var(--teal)"
                      ariaLabel={`${p.title} ${p.demoLabel ? `on the ${p.demoLabel}` : 'live demo'}`}
                    />
                  ) : null}
                  {!p.link && !p.demo && p.privateNote ? (
                    <span className="project-card__privateNote">{p.privateNote}</span>
                  ) : null}
                </div>
                <span className="project-card__hint project-card__hint--back" aria-hidden="true">flip back ↺</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Keyboard access to the flip (mouse users click the page itself) */}
      {buried ? null : (
        <button type="button" className="sr-only" onClick={() => onToggleFlip(p.id)} aria-pressed={flipped}>
          {flipped ? `Show ${p.title} sketch` : `Show ${p.title} details`}
        </button>
      )}
    </article>
  );
});

// Folder tab naming a pile, stuck to its back page
const PileTab = ({ stack, count }) => (
  <div
    className="project-pile-tab"
    style={{ left: stack.left - 4, top: stack.top - 60, zIndex: count + 1, ['--tab-rot']: `${stack.rotate * 0.5}deg` }}
    aria-hidden="true"
  >
    {stack.label} <span className="project-pile-tab__count">· {count}</span>
  </div>
);

// ‹ 2 / 6 › under a pile
const PileNav = ({ stack, top, count, onCycle }) => {
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') onCycle(1);
    else if (e.key === 'ArrowLeft') onCycle(-1);
    else return;
    e.preventDefault();
  };
  return (
    <div
      className="project-pile-nav"
      style={{ left: stack.left, top: stack.top + 398 }}
      role="group"
      aria-label={`${stack.label} pile`}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="project-pile-nav__btn"
        onClick={() => onCycle(-1)}
        aria-label={`Previous project in ${stack.label}`}
      >
        ‹
      </button>
      <span className="project-pile-nav__count" aria-live="polite">
        {top + 1} / {count}
      </span>
      <button
        type="button"
        className="project-pile-nav__btn"
        onClick={() => onCycle(1)}
        aria-label={`Next project in ${stack.label}`}
      >
        ›
      </button>
    </div>
  );
};

export const ProjectCards = () => {
  const [flippedId, setFlippedId] = useState(null);
  // Index (into the pile's members) of the card currently on top of each pile
  const [pileTops, setPileTops] = useState({});
  const busyRef = useRef({});
  const rootRef = useRef(null);

  const projects = useMemo(
    () => [...projectsData].sort((a, b) => parseDate(b.createdDate) - parseDate(a.createdDate)),
    []
  );

  // Newest project starts on top of each pile
  const stackMembers = useMemo(() => {
    const groups = {};
    projects.forEach((p) => {
      if (p.stack && PROJECT_STACKS[p.stack]) (groups[p.stack] = groups[p.stack] || []).push(p.id);
    });
    return groups;
  }, [projects]);

  const pileTopsRef = useRef(pileTops);
  pileTopsRef.current = pileTops;

  /**
   * dir +1: the top page slides out (toward `tossDir`) and tucks under the pile.
   * dir -1: the bottom page slides in from the left and lands on top.
   */
  const cyclePile = useCallback(
    (key, dir, tossDir = dir) => {
      const members = stackMembers[key];
      if (!members || members.length < 2 || busyRef.current[key]) return;
      const n = members.length;
      const top = pileTopsRef.current[key] || 0;
      const nextTop = (top + dir + n) % n;
      const elFor = (id) => rootRef.current?.querySelector(`[data-pid="${id}"]`);
      const commit = () => setPileTops((prev) => ({ ...prev, [key]: nextTop }));

      // Never bury a flipped page
      setFlippedId((prev) => (members.includes(prev) ? null : prev));

      const leaving = elFor(members[top]);
      const arriving = elFor(members[nextTop]);
      if (prefersReducedMotion()) {
        gsap.set([leaving, arriving].filter(Boolean), { x: 0, y: 0 });
        commit();
        return;
      }

      busyRef.current[key] = true;
      const done = () => {
        busyRef.current[key] = false;
      };
      if (dir > 0 && leaving) {
        gsap.to(leaving, {
          x: 320 * tossDir,
          y: -10,
          duration: 0.22,
          ease: 'power2.in',
          onComplete: () => {
            commit();
            gsap.to(leaving, { x: 0, y: 0, duration: 0.4, ease: 'power3.out', onComplete: done });
          },
        });
      } else if (arriving) {
        commit();
        gsap.fromTo(
          arriving,
          { x: -320, y: -10 },
          { x: 0, y: 0, duration: 0.4, ease: 'power3.out', onComplete: done }
        );
      } else {
        commit();
        done();
      }
    },
    [stackMembers]
  );

  const cyclers = useMemo(
    () =>
      Object.fromEntries(
        Object.keys(PROJECT_STACKS).map((k) => [
          k,
          {
            nav: (dir) => cyclePile(k, dir),
            // A swipe either way tosses the top page to the back of the pile
            swipe: (dir) => cyclePile(k, 1, dir),
          },
        ])
      ),
    [cyclePile]
  );

  // One page flipped at a time; clicking a flipped page turns it back
  const toggleFlip = useCallback((id) => {
    setFlippedId((prev) => (prev === id ? null : id));
  }, []);

  // Clicking anywhere outside the cards flips the open page back
  useEffect(() => {
    const onDocDown = (e) => {
      const root = rootRef.current;
      if (!root) return;
      if (root.contains(e.target)) return;
      setFlippedId(null);
    };
    document.addEventListener('pointerdown', onDocDown, true);
    return () => document.removeEventListener('pointerdown', onDocDown, true);
  }, []);

  return (
    <div ref={rootRef} className="project-cards-root" aria-label="Project cards">
      {projects.map((p, i) => {
        const stack = p.stack && PROJECT_STACKS[p.stack];
        if (!stack) {
          return (
            <ProjectCard
              key={p.id}
              p={p}
              pos={getCardPos(p, i)}
              pile={null}
              flipped={flippedId === p.id}
              onToggleFlip={toggleFlip}
            />
          );
        }
        const members = stackMembers[p.stack];
        const n = members.length;
        const depth = (members.indexOf(p.id) - (pileTops[p.stack] || 0) + n) % n;
        return (
          <ProjectCard
            key={p.id}
            p={p}
            pos={getStackPos(stack, depth)}
            pile={{ depth, size: n, onSwipe: cyclers[p.stack].swipe }}
            flipped={depth === 0 && flippedId === p.id}
            onToggleFlip={toggleFlip}
          />
        );
      })}
      {Object.entries(PROJECT_STACKS).map(([key, stack]) =>
        stackMembers[key] ? (
          <React.Fragment key={key}>
            <PileTab stack={stack} count={stackMembers[key].length} />
            <PileNav
              stack={stack}
              top={pileTops[key] || 0}
              count={stackMembers[key].length}
              onCycle={cyclers[key].nav}
            />
          </React.Fragment>
        ) : null
      )}
    </div>
  );
};
