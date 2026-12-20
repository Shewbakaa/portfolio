/**
 * Loads Hairline figures on demand.
 *
 * public/hairline/kernel.js is the hairline-create skill's engine, unchanged: a
 * classic script that defines the global `HL`. Each figure in
 * public/hairline/figures/<name>.js is a module that destructures `HL` and ends
 * by calling the global `hairline({ name, means, range, tour, mount })`. They
 * stay plain files (not bundled) so they are exactly what the skill's checks
 * validated; this module loads the kernel once, then each figure the first
 * time a card asks for it, and resolves with the figure's declaration.
 */

const BASE = `${process.env.PUBLIC_URL || ''}/hairline`;

const figures = new Map(); // name -> declaration
const waiting = new Map(); // name -> [resolve]
let kernel = null;

const addScript = (attrs) =>
  new Promise((resolve, reject) => {
    const s = document.createElement('script');
    Object.assign(s, attrs);
    s.onload = resolve;
    s.onerror = () => reject(new Error(`hairline: could not load ${attrs.src}`));
    document.head.appendChild(s);
  });

// The registry the figure modules call when they run
const installRegistry = () => {
  if (window.hairline?.portfolio) return;
  const register = (fig) => {
    figures.set(fig.name, fig);
    (waiting.get(fig.name) || []).forEach((resolve) => resolve(fig));
    waiting.delete(fig.name);
  };
  register.portfolio = true;
  window.hairline = register;
};

const loadKernel = () => {
  if (window.HL) return Promise.resolve(window.HL);
  kernel =
    kernel ||
    addScript({ src: `${BASE}/kernel.js`, async: true }).then(() => {
      if (!window.HL) throw new Error('hairline: kernel loaded without defining HL');
      return window.HL;
    });
  return kernel;
};

const requested = new Map(); // name -> Promise<declaration>

export function loadFigure(name) {
  if (figures.has(name)) return Promise.resolve(figures.get(name));
  if (requested.has(name)) return requested.get(name);
  installRegistry();
  const p = loadKernel().then(
    () =>
      new Promise((resolve, reject) => {
        waiting.set(name, [...(waiting.get(name) || []), resolve]);
        // A module script runs after it loads; hairline() resolves the wait
        addScript({ src: `${BASE}/figures/${name}.js`, type: 'module' }).then(() => {
          if (!figures.has(name)) reject(new Error(`hairline: ${name}.js did not declare "${name}"`));
        }, reject);
      })
  );
  // Let a failed load be retried later instead of caching the rejection
  p.catch(() => requested.delete(name));
  requested.set(name, p);
  return p;
}
