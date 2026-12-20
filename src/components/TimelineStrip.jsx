import React, { useCallback, useRef, useState } from 'react';
import '../styles/TimelineStrip.css';

// Life highlights, oldest first. `where` is the small line under the label;
// `icon` picks a doodle for life pins (school and work pins draw by type).
const TIMELINE_EVENTS = [
  { year: '2015', label: 'Played Nationals', where: 'basketball · Shillong', type: 'life', icon: 'hoops' },
  { year: '2017', label: 'Started B.Tech', where: 'KIT Kolhapur', type: 'education' },
  { year: '2021', label: 'SWE Intern', where: 'Persistent Systems', type: 'work' },
  { year: '2021', label: 'Started Masters', where: 'CSU Fullerton', type: 'education' },
  { year: '2023', label: 'Graduated MS', where: 'CSU Fullerton', type: 'education' },
  { year: '2024', label: 'Joined GGUSD', where: 'web developer', type: 'work' },
  { year: '2025', label: 'Career Day', where: 'Clinton Elementary', type: 'life', icon: 'chalk' },
  { year: '2026', label: 'Joined Droplet', where: 'software engineer II', type: 'work' },
  // Holiday-party ugly sweater contest: won 2024, 2025 and 2026
  { year: '2024–26', label: 'Ugly Sweater ×3', where: 'three wins running', type: 'life', icon: 'sweater' },
];

// Case-file span: a pin year is "2015" or a run like "2024–26"
const yearSpan = (y) => {
  const [, from, to] = y.match(/(\d{4})(?:–(\d{2}))?/);
  return [Number(from), to ? Number(from.slice(0, 2) + to) : Number(from)];
};
const SPAN = TIMELINE_EVENTS.map((ev) => yearSpan(ev.year));
const FIRST_YEAR = Math.min(...SPAN.map(([a]) => a));
const LAST_YEAR = Math.max(...SPAN.map(([, b]) => b));

// Board sits above the Now Playing / Currently Cooking cards (clear by ~24px)
const TIMELINE_POS = { left: -620, top: -1100 };

// Polaroid centre x / top y inside the cork area, plus tilt
const EVENT_POSITIONS = [
  { x: 250, y: 30, rot: -4 },
  { x: 386, y: 62, rot: 3 },
  { x: 522, y: 28, rot: -3 },
  { x: 658, y: 60, rot: 2.5 },
  { x: 794, y: 30, rot: -2 },
  { x: 930, y: 62, rot: 3 },
  { x: 1066, y: 32, rot: -3 },
  { x: 1202, y: 60, rot: 2 },
  { x: 1338, y: 30, rot: -3 },
];

const POLAROID_HALF_WIDTH = 65;
const PIN_Y_OFFSET = 3;
const YARN_SAG = 16;

const Doodle = ({ type, icon }) => {
  if (icon === 'hoops') {
    // A basketball, mid-bounce over its shadow
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="18" r="12" className="is-fill" />
        <path d="M8 18 h24 M20 6 v24 M11.5 9.5 q5 8.5 0 17 M28.5 9.5 q-5 8.5 0 17 M14 36 h12" />
      </svg>
    );
  }
  if (icon === 'sweater') {
    // A holiday sweater: long ribbed sleeves, a zigzag knit band, three dots for three wins
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path d="M14 7 L6 10 L3 31 L8.5 32 L10.5 18 V34 H29.5 V18 L31.5 32 L37 31 L34 10 L26 7 Q20 11 14 7 Z" className="is-fill" />
        <path d="M3.4 28 l5.6 1 M36.6 28 l-5.6 1 M10.5 30.5 h19 M10.5 21 l2.4 -3 2.4 3 2.4 -3 2.4 3 2.4 -3 2.4 3 2.4 -3 1.6 2" />
        <circle cx="15.5" cy="25.5" r="1.3" className="is-ink" />
        <circle cx="20" cy="25.5" r="1.3" className="is-ink" />
        <circle cx="24.5" cy="25.5" r="1.3" className="is-ink" />
      </svg>
    );
  }
  if (icon === 'chalk') {
    // A classroom chalkboard on its easel, a star chalked on it
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect x="6" y="7" width="28" height="19" rx="2" className="is-fill" />
        <path d="M13 26 l-4 9 M27 26 l4 9 M20 26 v6 M20 11 l1.6 3.4 3.7 0.5 -2.7 2.6 0.7 3.7 -3.3 -1.8 -3.3 1.8 0.7 -3.7 -2.7 -2.6 3.7 -0.5 z" />
      </svg>
    );
  }
  if (type === 'education') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path d="M4 16 L20 9 L36 16 L20 23 Z" className="is-fill" />
        <path d="M11 19 v7 q9 5 18 0 v-7 M34 17 v9" />
        <circle cx="34" cy="27" r="1.8" className="is-ink" />
      </svg>
    );
  }
  if (type === 'work') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect x="6" y="13" width="28" height="19" rx="3" className="is-fill" />
        <path d="M15 13 v-4 h10 v4 M6 21 h28" />
        <rect x="18" y="19" width="4" height="4" className="is-ink" />
      </svg>
    );
  }
  // Any other life moment: a heart
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 33 C8 25 5 18 8 13 c3 -5 9 -4 12 1 c3 -5 9 -6 12 -1 c3 5 0 12 -12 20 z" className="is-fill" />
    </svg>
  );
};

export const TimelineStrip = () => {
  const [dragById, setDragById] = useState(() => ({}));
  const [draggingId, setDraggingId] = useState(null);
  const dragRef = useRef({
    id: null,
    startClientX: 0,
    startClientY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
  });

  const getOffset = useCallback(
    (id) => dragById[id] || { x: 0, y: 0 },
    [dragById]
  );

  const onDown = useCallback(
    (e, id) => {
      e.stopPropagation();
      const o = dragById[id] || { x: 0, y: 0 };
      dragRef.current = {
        id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startOffsetX: o.x,
        startOffsetY: o.y,
      };
      setDraggingId(id);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [dragById]
  );

  const onMove = useCallback((e) => {
    const id = dragRef.current.id;
    if (!id) return;
    const dx = e.clientX - dragRef.current.startClientX;
    const dy = e.clientY - dragRef.current.startClientY;
    setDragById((prev) => ({
      ...prev,
      [id]: {
        x: dragRef.current.startOffsetX + dx,
        y: dragRef.current.startOffsetY + dy,
      },
    }));
  }, []);

  const onUp = useCallback((e) => {
    if (dragRef.current.id && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = {
      id: null,
      startClientX: 0,
      startClientY: 0,
      startOffsetX: 0,
      startOffsetY: 0,
    };
    setDraggingId(null);
  }, []);

  // Keyed per event (years repeat), so each polaroid drags on its own
  const nodes = TIMELINE_EVENTS.map((ev, i) => {
    const id = `${ev.year}-${ev.label}`;
    const off = getOffset(id);
    const pos = EVENT_POSITIONS[i];
    return { ...ev, ...pos, id, px: pos.x + off.x, py: pos.y + off.y };
  });

  return (
    <section
      id="card-timeline"
      className="timeline-strip"
      style={{ position: 'absolute', left: TIMELINE_POS.left, top: TIMELINE_POS.top }}
      aria-label="Timeline"
    >
      <div className="timeline-board">
        <div className="timeline-board__cork">
          <div className="timeline-casefile" aria-hidden="true">
            <span className="timeline-pin" />
            <span className="timeline-casefile__head">CASE FILE</span>
            the life of S. Pawar
            <br />
            {FIRST_YEAR} → {LAST_YEAR}
          </div>

          {/* Red yarn between the pins, sagging a little between each pair */}
          <svg className="timeline-board__yarn" aria-hidden="true">
            {nodes.slice(0, -1).map((a, i) => {
              const b = nodes[i + 1];
              const ay = a.py + PIN_Y_OFFSET;
              const by = b.py + PIN_Y_OFFSET;
              const mx = (a.px + b.px) / 2;
              const my = Math.max(ay, by) + YARN_SAG;
              return <path key={`${a.id}->${b.id}`} d={`M ${a.px} ${ay} Q ${mx} ${my} ${b.px} ${by}`} />;
            })}
          </svg>

          {nodes.map((ev) => (
            <div
              key={ev.id}
              className={`timeline-note timeline-note--${ev.type}${draggingId === ev.id ? ' is-dragging' : ''}`}
              style={{
                left: ev.px - POLAROID_HALF_WIDTH,
                top: ev.py,
                ['--tn-rot']: `${ev.rot}deg`,
              }}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => onDown(e, ev.id)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              {/* Intro pop target: no CSS transform here */}
              <div className="timeline-note__pop">
                <span className="timeline-pin" aria-hidden="true" />
                <div className="timeline-note__photo">
                  <Doodle type={ev.type} icon={ev.icon} />
                  <span className="timeline-note__year">{ev.year}</span>
                </div>
                <div className="timeline-note__label">{ev.label}</div>
                {ev.where ? <div className="timeline-note__where">{ev.where}</div> : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
