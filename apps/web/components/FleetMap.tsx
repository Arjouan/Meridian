'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { clamp, locate, plotCourse, timetable, type Point } from '@/lib/course';
import { currentTime } from '@/lib/demo';
import { drawFleet, limitLook, worldLook, zoomLook, type Look } from '@/lib/draw-chart';
import { day, describe, duration, place } from '@/lib/format';
import { operations } from '@/lib/operations';
import type { Theme } from '@/lib/theme';
import type { Voyage } from '@/lib/types';
import { fitCanvas, useChart } from './useChart';
import { useTheme } from './useTheme';

const HOUR = 3_600_000;
const STEP = 6 * HOUR;
/** Playing covers three days of sailing every second. */
const PLAY_SPEED = (72 * HOUR) / 1000;

/** Room for what sits on top of the chart. */
const padOf = (wide: boolean, theme: Theme) => {
  if (!wide) return { top: 76, right: 26, bottom: 44, left: 18 };
  return theme === 'work'
    ? { top: 50, right: 110, bottom: 60, left: 70 } // The list is beside the chart, not on it.
    : { top: 150, right: 90, bottom: 70, left: 440 };
};
// Same width as the layout change in globals.css and work.css.
const isWide = () => matchMedia('(min-width: 861px)').matches;

/** All voyages on one chart; the slider moves every ship to where it is on that date. */
export function FleetMap({ voyages }: { voyages: Voyage[] }) {
  const theme = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  const sizeOf = (surface: HTMLCanvasElement) => ({
    width: surface.clientWidth,
    height: surface.clientHeight,
    pad: padOf(isWide(), theme),
  });
  const places = useRef<{ id: string; at: Point }[]>([]);
  const routes = useMemo(
    () => voyages.map((voyage) => ({ voyage, course: plotCourse(voyage, place) })),
    [voyages],
  );
  // When each voyage has a ship on the chart, earliest first.
  const windows = useMemo(
    () =>
      voyages
        .flatMap((voyage) => {
          const dates = timetable(voyage)
            .flatMap(({ arrive, depart }) => [arrive, depart])
            .filter((date): date is number => date !== null);
          return dates.length ? [{ start: Math.min(...dates), end: Math.max(...dates) }] : [];
        })
        .sort((a, b) => a.start - b.start),
    [voyages],
  );
  const dated = windows.length > 0;
  const first = dated ? Math.floor(windows[0].start / STEP) * STEP : 0;
  const last = dated ? Math.ceil(Math.max(...windows.map((w) => w.end)) / STEP) * STEP : 0;

  const [date, setDate] = useState(first);
  const [today, setToday] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  /** Where someone moved the chart to. Null shows every voyage. */
  const [look, setLook] = useState<Look | null>(null);
  const drawn = useRef<Look | null>(null);
  const fingers = useRef(new Map<number, Point>());
  const dragged = useRef(0);
  const { coast, paint } = useChart(canvas);

  // Today is only known in the browser: the public demo is built ahead of time.
  useEffect(() => {
    const now = Math.round(currentTime() / STEP) * STEP;
    setDate(clamp(now, first, last));
    setToday(now >= first && now <= last ? now : null);
  }, [first, last]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let before = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.min(now - before, 50);
      before = now;
      setDate((current) => {
        const next = current + elapsed * PLAY_SPEED;
        // Skip the weeks when no ship is out.
        const busy = windows.some((w) => next >= w.start && next <= w.end);
        const upcoming = windows.find((w) => w.start > next);
        return Math.min(busy || !upcoming ? next : upcoming.start, last);
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, windows, last]);

  useEffect(() => {
    if (playing && date >= last) setPlaying(false);
  }, [playing, date, last]);

  /** How late each voyage is now, which says nothing about the other dates of the slider. */
  const lateBy = useMemo(() => {
    const late = today === null ? [] : operations(voyages, currentTime()).late;
    return new Map(late.map(({ voyage, by }) => [voyage.id, by]));
  }, [voyages, today]);
  const ships = useMemo(
    () =>
      routes.map((route) => ({
        ...route,
        where: locate(route.voyage, route.course, date),
        late: date === today ? lateBy.get(route.voyage.id) : undefined,
      })),
    [routes, date, today, lateBy],
  );

  useEffect(() => {
    const surface = canvas.current;
    const c = surface?.getContext('2d');
    if (!surface || !c) return;
    const wide = isWide();
    const pad = padOf(wide, theme);
    const size = fitCanvas(surface);
    const chart = drawFleet(c, {
      ...size,
      coast,
      ships: ships.map(({ voyage, course, where, late }) => ({
        id: voyage.id,
        name: voyage.vessel.name,
        course,
        position: 'position' in where ? where.position : undefined,
        tone: late ? 'late' : where.state === 'sea' ? 'sea' : 'port',
      })),
      selected,
      theme,
      wide,
      look: look && limitLook(look, { ...size, pad }),
      pad,
    });
    places.current = chart.places;
    drawn.current = chart.look;
  }, [ships, selected, look, theme, coast, paint]);

  /** Zooms on a point of the canvas, or on the middle of its free part. */
  const zoom = (by: number, at?: Point) => {
    const surface = canvas.current;
    const from = drawn.current;
    if (!surface || !from) return;
    const size = sizeOf(surface);
    const { pad, width, height } = size;
    const middle: Point = [(pad.left + width - pad.right) / 2, (pad.top + height - pad.bottom) / 2];
    drawn.current = zoomLook(from, by, at ?? middle, size);
    setLook(drawn.current);
  };
  const pan = (x: number, y: number) => {
    const surface = canvas.current;
    const from = drawn.current;
    if (!surface || !from) return;
    const { center, scale } = from;
    drawn.current = limitLook(
      { scale, center: [center[0] - x / scale, center[1] - y / scale] },
      sizeOf(surface),
    );
    setLook(drawn.current);
  };

  // React listens to the wheel passively, which cannot stop the page from scrolling.
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  useEffect(() => {
    const surface = canvas.current;
    const onWheel = (event: WheelEvent) => {
      // On a narrow window the page itself scrolls. Pinching a trackpad always comes with ctrlKey.
      if (!isWide() && !event.ctrlKey) return;
      event.preventDefault();
      const lines = event.deltaMode === 1 ? 16 : 1;
      const by = Math.exp(-event.deltaY * lines * (event.ctrlKey ? 0.01 : 0.002));
      zoomRef.current(clamp(by, 0.5, 2), [event.offsetX, event.offsetY]);
    };
    surface?.addEventListener('wheel', onWheel, { passive: false });
    return () => surface?.removeEventListener('wheel', onWheel);
  }, []);

  const pointOf = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  const onDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    if (fingers.current.size === 0) dragged.current = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, pointOf(event));
  };
  /** One finger moves the chart, two also zoom it. */
  const onDrag = (event: PointerEvent<HTMLCanvasElement>) => {
    const to = pointOf(event);
    const from = fingers.current.get(event.pointerId);
    if (!from) {
      event.currentTarget.style.cursor = shipAt(to) ? 'pointer' : '';
      return;
    }
    dragged.current += Math.hypot(to[0] - from[0], to[1] - from[1]);
    fingers.current.set(event.pointerId, to);
    // A finger is never quite still: a tap must not move the chart.
    if (dragged.current < 6) return;
    event.currentTarget.style.cursor = 'grabbing';
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    if (!other) {
      pan(to[0] - from[0], to[1] - from[1]);
      return;
    }
    const gap = (p: Point) => Math.max(20, Math.hypot(p[0] - other[0], p[1] - other[1]));
    pan((to[0] - from[0]) / 2, (to[1] - from[1]) / 2);
    zoom(gap(to) / gap(from), [(to[0] + other[0]) / 2, (to[1] + other[1]) / 2]);
  };
  const onUp = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!fingers.current.delete(event.pointerId)) return;
    event.currentTarget.style.cursor = '';
    if (event.type === 'pointerup' && dragged.current < 6) setSelected(shipAt(pointOf(event)));
  };
  const onKey = (event: KeyboardEvent) => {
    const moves: Record<string, () => void> = {
      ArrowLeft: () => pan(80, 0),
      ArrowRight: () => pan(-80, 0),
      ArrowUp: () => pan(0, 80),
      ArrowDown: () => pan(0, -80),
      '+': () => zoom(1.5),
      '=': () => zoom(1.5),
      '-': () => zoom(1 / 1.5),
    };
    if (!moves[event.key] || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    moves[event.key]();
  };

  /** The ship under the pointer, if any. */
  const shipAt = (point: Point) => {
    const distance = ({ at }: { at: Point }) => Math.hypot(at[0] - point[0], at[1] - point[1]);
    const [nearest] = [...places.current].sort((a, b) => distance(a) - distance(b));
    return nearest && distance(nearest) < 32 ? nearest.id : null;
  };

  const move = (to: number) => {
    setPlaying(false);
    setDate(to);
  };
  const play = () => {
    if (!playing && date >= last) setDate(first);
    setPlaying(!playing);
  };

  return (
    <>
      <h1>Fleet map</h1>
      <div className="chart">
        <canvas
          ref={canvas}
          role="img"
          aria-label="World chart with every voyage. The arrow keys move it, plus and minus zoom."
          tabIndex={0}
          onKeyDown={onKey}
          onPointerDown={onDown}
          onPointerMove={onDrag}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />
        <div className="chart-tools" role="group" aria-label="Chart">
          <button type="button" aria-label="Zoom in" onClick={() => zoom(1.8)}>
            +
          </button>
          <button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.8)}>
            −
          </button>
          <button
            type="button"
            onClick={() => canvas.current && setLook(worldLook(sizeOf(canvas.current)))}
          >
            World
          </button>
          <button type="button" onClick={() => setLook(null)}>
            Fleet
          </button>
        </div>
        <p className="chart-key">
          <span className="sea">At sea</span>
          <span className="port">In port</span>
          <span className="late">Late today</span>
        </p>
      </div>

      {dated && (
        <div className="timeline">
          <button type="button" onClick={play}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <label htmlFor="map-date">
            <span className="sr-only">Date shown: </span>
            {day(date)}
          </label>
          <input
            id="map-date"
            type="range"
            min={first}
            max={last}
            step={STEP}
            value={date}
            aria-valuetext={day(date)}
            onChange={(event) => move(Number(event.target.value))}
          />
          <button type="button" disabled={today === null} onClick={() => today && move(today)}>
            Today
          </button>
        </div>
      )}

      <section className="fleet-list" aria-label="Voyages">
        <ul>
          {ships.map(({ voyage, course, where, late }) => (
            <li key={voyage.id}>
              <button
                type="button"
                aria-pressed={voyage.id === selected}
                onClick={() => {
                  setSelected(voyage.id === selected ? null : voyage.id);
                  // The voyage may be outside the part of the world on screen.
                  setLook(null);
                }}
              >
                <b>{voyage.vessel.name}</b>
                <span className="code">{voyage.reference}</span>
                <span>{course.stops.map((stop) => stop.name).join(' → ')}</span>
                <span className={where.state === 'sea' ? 'live' : undefined}>
                  {describe(where)}
                </span>
                {late && <span className="missing">Late by {duration(late)}</span>}
              </button>
              {voyage.id === selected && (
                <Link href={`/voyages/${voyage.id}`}>Open voyage {voyage.reference}</Link>
              )}
            </li>
          ))}
        </ul>
        <p>
          Positions are estimated from port call dates.
          {routes.some(({ course }) => course.direct) &&
            ' Legs without a known sea route are drawn as direct lines.'}
        </p>
      </section>
    </>
  );
}
