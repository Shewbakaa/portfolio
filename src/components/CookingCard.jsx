import React, { useCallback, useRef, useState } from 'react';
import './CookingCard.css';

// Where the card sits when nothing is cooking
const EMPTY_POS = { left: 400, top: -615 };

/**
 * What is being built right now. Leave empty to show the "nothing cooking" card.
 * Entry shape:
 *   { id, basePos: { left, top }, platform, platformColor, title, subtitle, url?,
 *     stack: [{ label, hot }], progress (0-100), startedDate, eta, chefNote }
 */
export const COOKING_PROJECTS = [];

// `project` is null when nothing is cooking
function CookingCardItem({ project }) {
  const basePos = project?.basePos || EMPTY_POS;
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const dragRef = useRef({
    active: false,
    startClientX: 0,
    startClientY: 0,
    startX: 0,
    startY: 0,
  });

  const onPointerDown = useCallback(
    (e) => {
      e.stopPropagation();
      dragRef.current = {
        active: true,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: drag.x,
        startY: drag.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [drag.x, drag.y]
  );

  const onPointerMove = useCallback((e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startClientX;
    const dy = e.clientY - dragRef.current.startClientY;
    setDrag({
      x: dragRef.current.startX + dx,
      y: dragRef.current.startY + dy,
    });
  }, []);

  const onPointerUp = useCallback((e) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current.active = false;
  }, []);

  const p = Math.min(100, Math.max(0, project?.progress || 0));
  const titleEl = project?.url ? (
    <a
      className="cooking-card__title-link"
      href={project.url}
      target="_blank"
      rel="noreferrer"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {project.title}
    </a>
  ) : (
    project?.title
  );

  return (
    <div
      id={project?.id || 'cooking-card'}
      className={`cooking-card${project ? '' : ' cooking-card--empty'}`}
      style={{
        position: 'absolute',
        left: basePos.left + drag.x,
        top: basePos.top + drag.y,
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      aria-label={`Currently cooking: ${project ? project.title : 'nothing'}`}
    >
      <div className="cooking-card__inner">
        <header className="cooking-card__header">
          <div className="cooking-card__flames" aria-hidden="true">
            <span className="cooking-card__flame cooking-card__flame--1" />
            <span className="cooking-card__flame cooking-card__flame--2" />
            <span className="cooking-card__flame cooking-card__flame--3" />
          </div>
          <div className="cooking-card__header-title-wrap">
            <span className="cooking-card__header-label">CURRENTLY COOKING</span>
          </div>
          <span className="cooking-card__status-dot" aria-hidden="true" />
        </header>

        {project ? (
          <>
            <div className="cooking-card__body">
              <span
                className="cooking-card__platform"
                style={{ backgroundColor: project.platformColor }}
              >
                {project.platform}
              </span>
              <h2 className="cooking-card__title">{titleEl}</h2>
              <p className="cooking-card__subtitle">{project.subtitle}</p>

              <section className="cooking-card__section cooking-card__section--ingredients">
                <h3 className="cooking-card__section-label">INGREDIENTS</h3>
                <ul className="cooking-card__tags">
                  {project.stack.map((item) => (
                    <li key={item.label}>
                      <span
                        className={`cooking-card__tag${item.hot ? ' cooking-card__tag--hot' : ''}`}
                      >
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="cooking-card__section cooking-card__section--progress">
                <div className="cooking-card__progress-head">
                  <span className="cooking-card__progress-label">DONE</span>
                  <span className="cooking-card__progress-pct">{p}%</span>
                </div>
                <div className="cooking-card__bar">
                  <div className="cooking-card__fill" style={{ width: `${p}%` }}>
                    <span className="cooking-card__fill-cursor" aria-hidden="true" />
                  </div>
                </div>
                <div className="cooking-card__eta-row">
                  <span>{project.startedDate}</span>
                  <span>{project.eta}</span>
                </div>
              </section>
            </div>

            <footer className="cooking-card__footer">
              <div className="cooking-card__footer-label">CHEF&apos;S NOTE</div>
              <p className="cooking-card__footer-note">
                <span className="cooking-card__quote" aria-hidden="true">
                  &ldquo;
                </span>
                {project.chefNote}
                <span className="cooking-card__quote" aria-hidden="true">
                  &rdquo;
                </span>
              </p>
            </footer>
          </>
        ) : (
          <div className="cooking-card__body">
            <h2 className="cooking-card__title">Nothing</h2>
            <p className="cooking-card__subtitle">Stove&apos;s currently empty.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export const CookingCard = () => (
  <>
    {COOKING_PROJECTS.length ? (
      COOKING_PROJECTS.map((project) => <CookingCardItem key={project.id} project={project} />)
    ) : (
      <CookingCardItem project={null} />
    )}
  </>
);
