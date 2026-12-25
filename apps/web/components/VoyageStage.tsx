'use client';

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { clamp, mix, plotCourse, sail, span, type Point } from '@/lib/course';
import { buildCoast, drawChart } from '@/lib/draw-chart';
import { day, place } from '@/lib/format';
import type { Voyage } from '@/lib/types';

// Keep in step with the same query in globals.css, which pins the scene while it plays.
const CINEMA =
  '(min-width: 861px) and (min-height: 660px) and (prefers-reduced-motion: no-preference)';
const WIDE = '(min-width: 861px)';

/**
 * The home page scene: scrolling sails the ship along the voyage, then brings in the panel.
 * On small screens, or with reduced motion, it is a still chart with the ship part-way.
 */
export function VoyageStage({
  voyage,
  children,
  panel,
}: {
  voyage: Voyage;
  children: ReactNode;
  panel: ReactNode;
}) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dateCell = useRef<HTMLElement>(null);
  const aside = useRef<HTMLDivElement>(null);
  const course = useMemo(() => plotCourse(voyage, place), [voyage]);

  useEffect(() => {
    const root = stage.current;
    const surface = canvas.current;
    const side = aside.current;
    const c = surface?.getContext('2d');
    if (!root || !surface || !side || !c) return;

    const cinema = matchMedia(CINEMA);
    const wide = matchMedia(WIDE);
    let coast: Path2D | null = null;
    let heading: number | null = null;
    let shown: number | null = null;
    let frame = 0;
    let last = 0;
    let visible = false;
    let stopped = false;

    const wake = () => {
      if (!frame && visible && !stopped) frame = requestAnimationFrame(tick);
    };

    function tick(time: number) {
      frame = 0;
      if (!root || !surface || !side || !c) return;
      const elapsed = clamp(time - last, 0, 50);
      last = time;

      const playing = cinema.matches;
      const target = playing
        ? clamp(-root.getBoundingClientRect().top / (root.offsetHeight - innerHeight))
        : 0.46;
      shown =
        !playing || shown === null ? target : shown + (target - shown) * (1 - Math.exp(-elapsed / 110));
      if (Math.abs(target - shown) < 0.0002) shown = target;

      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = surface.clientWidth;
      const h = surface.clientHeight;
      if (surface.width !== Math.round(w * dpr) || surface.height !== Math.round(h * dpr)) {
        surface.width = Math.round(w * dpr);
        surface.height = Math.round(h * dpr);
      }

      // The ship ends clear of the title, above the panel.
      const ship: Point = playing
        ? [w * mix(0.68, 0.84, span(shown, 0.6, 0.84)), h * mix(0.52, 0.27, span(shown, 0.7, 0.86))]
        : [w * (wide.matches ? 0.68 : 0.5), Math.min(h * 0.5, w * (wide.matches ? 0.27 : 0.64))];
      const sailed = span(shown, 0.04, 0.84);
      const drawn = drawChart(c, {
        width: w,
        height: h,
        dpr,
        coast,
        course,
        sailed,
        ship,
        heading,
        wide: wide.matches,
      });
      heading = drawn.heading;

      if (dateCell.current) dateCell.current.textContent = day(sail(course, sailed).date);
      const arrived = playing ? span(shown, 0.76, 0.88) : 1;
      side.style.opacity = String(arrived);
      side.style.visibility = arrived ? 'visible' : 'hidden';
      side.style.transform = arrived < 1 ? `translateY(${(1 - arrived) * 90}px)` : 'none';

      if (drawn.turning || shown !== target) wake();
    }

    import('@/lib/coastline.json').then((rings) => {
      coast = buildCoast(rings.default);
      wake();
    });
    // The canvas only uses a web font once it has loaded.
    Promise.all([
      document.fonts.load('700 21px "Sora"'),
      document.fonts.load('500 16px "Space Grotesk"'),
    ]).then(wake, wake);

    const watcher = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        wake();
      },
      { rootMargin: '80px' },
    );
    watcher.observe(root);
    const resizer = new ResizeObserver(wake);
    resizer.observe(surface);
    addEventListener('scroll', wake, { passive: true });
    cinema.addEventListener('change', wake);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      resizer.disconnect();
      removeEventListener('scroll', wake);
      cinema.removeEventListener('change', wake);
    };
  }, [course]);

  const { portCalls } = voyage;
  return (
    <section className="stage" ref={stage} aria-label="Meridian">
      <div className="stage-view">
        <canvas ref={canvas} aria-hidden="true" />
        <div className="stage-ui">
          <h1>Meridian</h1>
          <div className="note-card">
            {children}
            <dl className="log">
              <dt>Vessel</dt>
              <dd>{voyage.vessel.name}</dd>
              <dt>Voyage</dt>
              <dd>
                {place(portCalls[0].port.name)} to {place(portCalls[portCalls.length - 1].port.name)}
              </dd>
              <dt>Planned</dt>
              <dd className="live" ref={dateCell}>
                {day(portCalls[0].plannedDeparture)}
              </dd>
            </dl>
            {course.direct && (
              <p className="aside-note">Legs without a known sea route are drawn as direct lines.</p>
            )}
          </div>
          <div className="stage-panel" ref={aside}>
            {panel}
          </div>
        </div>
      </div>
    </section>
  );
}
