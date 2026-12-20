import React, { useEffect, useRef, useState } from 'react';
import { loadFigure } from './loadFigure';
import FRAMES from './figureFrames.json';
import './HairlineFigure.css';

/**
 * Figures are fitted to a 400 x 320 viewBox with room for their widest pose,
 * so in a small frame the drawing can sit small. Scale the stage (never the
 * drawing) so the figure's whole motion box (FRAMES, measured with
 * hairline/gallery.html's measureFigures()) fills its container. The kernel
 * reads the pointer from the stage's client rect, so hover stays exact.
 */
const frameStage = (stage, svg, name) => {
  const box = stage.parentElement;
  if (!box?.clientWidth || !stage.offsetWidth) return;
  const uw = (400 * box.clientWidth) / stage.offsetWidth;
  const uh = (320 * box.clientHeight) / stage.offsetHeight;
  let frame = FRAMES[name];
  let room = 0.97;
  if (!frame) {
    // Not measured yet: frame the rest pose, with a margin for motion
    const b = svg.getBBox();
    if (!b.width || !b.height) return;
    frame = [b.x, b.y, b.x + b.width, b.y + b.height];
    room = 0.82;
  }
  const [x0, y0, x1, y1] = frame;
  const s = Math.max(1, Math.min(1.6, (room * uw) / (x1 - x0), (room * uh) / (y1 - y0)));
  const tx = -(((x0 + x1) / 2 - 200) / 400) * 100 * s;
  const ty = -(((y0 + y1) / 2 - 160) / 320) * 100 * s;
  stage.style.transform = `translate(${tx.toFixed(2)}%, ${ty.toFixed(2)}%) scale(${s.toFixed(3)})`;
};

/**
 * One Hairline figure. `play` walks the figure's own tour (an unseen pointer)
 * while true; a real pointer always takes over, and the kernel sleeps the
 * figure offscreen and rests it under reduced motion.
 */
export function HairlineFigure({ name, play = false, className = '' }) {
  const stageRef = useRef(null);
  const readRef = useRef(null);
  const figRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    if (!name || !stage) return undefined;
    let cancelled = false;
    let handle = null;

    loadFigure(name)
      .then((fig) => {
        if (cancelled) return;
        const { HL } = window;
        HL.inject(document);
        stage.setAttribute('data-hairline', fig.name);
        stage.setAttribute('role', 'img');
        stage.setAttribute('aria-label', fig.means);
        const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
        // The read-out names what is under the pointer; "rest" shows nothing
        const read = {
          get textContent() {
            return readRef.current?.textContent || 'rest';
          },
          set textContent(v) {
            if (readRef.current) readRef.current.textContent = v && v !== 'rest' ? String(v) : '';
          },
        };
        handle = fig.mount({ stage, svg, read }, fig.range[1]);
        frameStage(stage, svg, fig.name);
        figRef.current = fig;
        setReady(true);
      })
      .catch((err) => console.error(err));

    return () => {
      cancelled = true;
      handle?.destroy();
      figRef.current = null;
      stage.replaceChildren();
      ['data-hairline', 'role', 'aria-label', 'style'].forEach((a) => stage.removeAttribute(a));
      if (readRef.current) readRef.current.textContent = '';
      setReady(false);
    };
  }, [name]);

  useEffect(() => {
    const fig = figRef.current;
    if (!ready || !play || !fig) return undefined;
    const tour = window.HL.tour(stageRef.current, fig.tour || window.HL.LAP);
    return () => tour.stop();
  }, [ready, play]);

  return (
    <div className={`hairline-figure ${className}`.trim()}>
      <div ref={stageRef} className="hairline-figure__stage" />
      <span ref={readRef} className="hairline-figure__read" aria-hidden="true" />
      {ready ? null : <span className="hairline-figure__placeholder" aria-hidden="true" />}
    </div>
  );
}
