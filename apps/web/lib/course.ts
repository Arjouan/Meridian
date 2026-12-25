// Turns a voyage's port calls into a course on a Mercator chart.
import type { Voyage } from './types';

export type Point = [x: number, y: number];

const RAD = Math.PI / 180;
export const DEGREE = RAD;
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const mix = (a: number, b: number, f: number) => a + (b - a) * f;
/** 0 to 1 as p goes from a to b, easing at both ends. */
export const span = (p: number, a: number, b: number) => {
  const f = clamp((p - a) / (b - a));
  return f * f * (3 - 2 * f);
};
export const mercator = (lon: number, lat: number): Point => [
  lon * RAD,
  -Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)),
];

// Hand-placed waypoints ([longitude, latitude]) that keep known routes at sea.
// A pair of ports without a lane here gets a direct line.
type Waypoints = [number, number][];
const SINGAPORE_TO_CHANNEL: Waypoints = [
  [103.9, 1.2], [101.2, 2.7], [98, 5.2], [95.2, 6.3], [88, 5.6], [80.5, 5.2], [72, 8], [60, 11.8],
  [51.8, 12.5], [45.5, 12.1], [43.3, 12.6], [41, 16], [38, 21], [35.2, 26], [33.6, 28],
  [32.6, 29.8], [32.4, 31.5], [28, 33], [20, 35], [11.5, 37.5], [5, 37.7], [-2, 36.2],
  [-5.5, 35.95], [-7.6, 36], [-9.9, 37], [-10.1, 39.5], [-9.9, 43.6], [-5.7, 48.7], [-3, 49.8],
];
const LANES: Record<string, Waypoints> = {
  'SGSIN-NLRTM': [...SINGAPORE_TO_CHANNEL, [0, 50.35], [1.5, 51.05], [3.1, 51.8], [4.1, 51.97]],
  'SGSIN-FRLEH': [...SINGAPORE_TO_CHANNEL, [-1.3, 49.95], [0.1, 49.5]],
  'FRLEH-NLRTM': [
    [0.1, 49.5], [0.2, 50.05], [1.2, 50.8], [1.7, 51.1], [2.6, 51.6], [3.6, 51.95], [4.1, 51.97],
  ],
};

/** Goes the short way round: Tokyo to Los Angeles crosses the Pacific, past 180°. */
function shortWay(points: Waypoints, from: number): Waypoints {
  let previous = from;
  return points.map(([lon, lat]) => {
    previous = lon + 360 * Math.round((previous - lon) / 360);
    return [previous, lat];
  });
}

type Port = Voyage['portCalls'][number]['port'];
function lane(from: Port, to: Port) {
  const there = LANES[`${from.locode}-${to.locode}`];
  if (there) return there;
  const back = LANES[`${to.locode}-${from.locode}`];
  return back && [...back].reverse();
}

/** Catmull-Rom curve through the waypoints. */
function smooth(points: Point[]) {
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const d = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < 14; k++) {
      const t = k / 14;
      const at = (n: 0 | 1) =>
        0.5 *
        (2 * b[n] +
          (c[n] - a[n]) * t +
          (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
          (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export type Course = {
  track: Point[];
  /** Distance sailed at each point of the track. */
  miles: number[];
  stops: { name: string; at: Point }[];
  legs: { end: number; depart: string | null; arrive: string | null }[];
  /** True when at least one leg is a direct line, not a real route. */
  direct: boolean;
};

export function plotCourse(voyage: Voyage, nameOf: (name: string) => string): Course {
  const calls = voyage.portCalls;
  const track: Point[] = [];
  const ends: number[] = [];
  const stops: Course['stops'] = [];
  let direct = false;
  let longitude = calls[0]?.port.longitude ?? 0;

  for (let i = 0; i < calls.length - 1; i++) {
    const from = calls[i].port;
    const to = calls[i + 1].port;
    const known = lane(from, to);
    if (!known) direct = true;
    const waypoints = shortWay(
      known ?? [[from.longitude, from.latitude], [to.longitude, to.latitude]],
      longitude,
    );
    longitude = waypoints[waypoints.length - 1][0];
    const leg = smooth(waypoints.map(([lon, lat]) => mercator(lon, lat)));
    if (i === 0) stops.push({ name: nameOf(from.name), at: leg[0] });
    stops.push({ name: nameOf(to.name), at: leg[leg.length - 1] });
    track.push(...leg);
    ends.push(track.length - 1);
  }

  const miles = [0];
  for (let i = 1; i < track.length; i++) {
    miles.push(miles[i - 1] + Math.hypot(track[i][0] - track[i - 1][0], track[i][1] - track[i - 1][1]));
  }
  const legs = ends.map((end, i) => ({
    end: miles[end],
    depart: calls[i].plannedDeparture,
    arrive: calls[i + 1].plannedArrival,
  }));
  return { track, miles, stops, legs, direct };
}

export type Position = { at: Point; /** The first track point still ahead. */ next: number };

function positionAt({ track, miles }: Course, goal: number): Position {
  const next = Math.max(1, miles.findIndex((m) => m >= goal));
  const t = (goal - miles[next - 1]) / (miles[next] - miles[next - 1] || 1);
  return {
    next,
    at: [
      mix(track[next - 1][0], track[next][0], t),
      mix(track[next - 1][1], track[next][1], t),
    ],
  };
}

/** Where the ship is after a fraction f of the whole course, and the planned date there. */
export function sail(course: Course, f: number) {
  const { miles, legs } = course;
  const goal = f * miles[miles.length - 1];
  const i = Math.max(0, legs.findIndex((leg) => leg.end >= goal));
  const { end, depart, arrive } = legs[i];
  const start = i ? legs[i - 1].end : 0;
  const date =
    depart && arrive
      ? mix(Date.parse(depart), Date.parse(arrive), (goal - start) / (end - start || 1))
      : null;
  return { ...positionAt(course, goal), date };
}

export const hasRoute = (v: Voyage) => v.portCalls.length > 1 && v.status !== 'CANCELLED';

/** For sorting voyages by their planned departure. */
export const latestFirst = (a: Voyage, b: Voyage) =>
  (b.portCalls[0]?.plannedDeparture ?? '').localeCompare(a.portCalls[0]?.plannedDeparture ?? '');

/** The voyage to show on the home page: one at sea if there is one, else the next with a route. */
export function featured(voyages: Voyage[]) {
  const routed = voyages.filter(hasRoute);
  return routed.find((v) => v.status === 'IN_PROGRESS') ?? routed[0] ?? null;
}

const time = (...dates: (string | null | undefined)[]) => {
  const known = dates.find(Boolean);
  return known ? Date.parse(known) : null;
};
/** Arrival and departure at each port call: the actual dates once known, else the planned ones. */
export const timetable = (voyage: Voyage) =>
  voyage.portCalls.map((call) => ({
    port: call.port,
    arrive: time(call.actualArrival, call.plannedArrival),
    depart: time(call.actualDeparture, call.plannedDeparture),
  }));

export type Whereabouts =
  | { state: 'undated' }
  | { state: 'waiting' | 'arrived'; date: number; port: Port }
  | { state: 'port'; port: Port; position: Position }
  | { state: 'sea'; port: Port; date: number; position: Position };

/** Where a voyage's ship is at a moment in time, assuming a steady speed between ports. */
export function locate(voyage: Voyage, course: Course, now: number): Whereabouts {
  const calls = timetable(voyage);
  const lastCall = calls[calls.length - 1];
  const start = calls[0].arrive ?? calls[0].depart;
  const finish = lastCall.arrive;
  if (start === null || finish === null) return { state: 'undated' };
  if (now < start) return { state: 'waiting', date: calls[0].depart ?? start, port: calls[0].port };
  if (now > (lastCall.depart ?? finish)) return { state: 'arrived', date: finish, port: lastCall.port };

  for (let i = 0; i < calls.length; i++) {
    const from = i ? course.legs[i - 1].end : 0;
    const { depart, port } = calls[i];
    const following = calls[i + 1];
    if (!following || (depart !== null && now < depart)) {
      return { state: 'port', port, position: positionAt(course, from) };
    }
    if (depart === null || following.arrive === null) return { state: 'undated' };
    if (now < following.arrive) {
      const f = (now - depart) / (following.arrive - depart);
      return {
        state: 'sea',
        port: following.port,
        date: following.arrive,
        position: positionAt(course, mix(from, course.legs[i].end, f)),
      };
    }
  }
  return { state: 'undated' };
}
