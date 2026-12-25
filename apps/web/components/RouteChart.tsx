'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { hasRoute, locate, mercator, plotCourse } from '@/lib/course';
import { currentTime } from '@/lib/demo';
import { drawFleet } from '@/lib/draw-chart';
import { describe, place } from '@/lib/format';
import { operations } from '@/lib/operations';
import type { Port, Voyage } from '@/lib/types';
import { fitCanvas, useChart } from './useChart';
import { useTheme } from './useTheme';

/** A still chart of some voyages, with each ship where it should be now, or of a single port. */
export function RouteChart({
  voyages = [],
  port,
  title,
}: {
  voyages?: Voyage[];
  port?: Port;
  /** Replaces the line that says where the ship is, when there are several ships. */
  title?: string;
}) {
  const theme = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  const { coast, paint } = useChart(canvas);
  // The time is only known in the browser: the public demo is built ahead of time.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(currentTime()), []);

  const routes = useMemo(
    () => voyages.filter(hasRoute).map((voyage) => ({ voyage, course: plotCourse(voyage, place) })),
    [voyages],
  );
  const ships = useMemo(
    () =>
      routes.map((route) => ({
        ...route,
        where: now === null ? null : locate(route.voyage, route.course, now),
      })),
    [routes, now],
  );
  const late = useMemo(() => {
    const problems = now === null ? [] : operations(voyages, now).late;
    return new Set(problems.map(({ voyage }) => voyage.id));
  }, [voyages, now]);
  // The ship is in one place: at sea or in port if it is out, else its next or its last voyage.
  const status =
    ships.find(({ where }) => where?.state === 'sea' || where?.state === 'port') ??
    ships.filter(({ where }) => where?.state === 'waiting').pop() ??
    ships[0];

  useEffect(() => {
    const surface = canvas.current;
    const c = surface?.getContext('2d');
    if (!surface || !c) return;
    drawFleet(c, {
      ...fitCanvas(surface),
      coast,
      ships: ships.map(({ voyage, course, where }) => ({
        id: voyage.id,
        name: voyage.vessel.name,
        course,
        position: where && 'position' in where ? where.position : undefined,
        tone: late.has(voyage.id) ? 'late' : where?.state === 'sea' ? 'sea' : 'port',
      })),
      ports: port && [{ name: place(port.name), at: mercator(port.longitude, port.latitude) }],
      selected: null,
      theme,
      wide: false,
      pad: { top: 40, right: 40, bottom: 48, left: 40 },
    });
  }, [ships, late, port, theme, coast, paint]);

  if (!routes.length && !port) return null;
  return (
    <figure className="route">
      {status?.where && (
        <figcaption>
          <b>{title ?? describe(status.where)}</b>
          <span>Estimated from port call dates{routes.some(({ course }) => course.direct) && '. Direct lines are not real routes'}</span>
        </figcaption>
      )}
      <canvas ref={canvas} aria-hidden="true" />
    </figure>
  );
}
