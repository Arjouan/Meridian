// Paints the nautical chart. No React here: VoyageChart decides when to call it.
import { DEGREE, clamp, mercator, sail, type Course, type Point, type Position } from './course';
import type { Theme } from './theme';

const INK = '#15294c';
const PAPER = '#fffdf6';
const COURSE = '#a3195b';

/** What a ship's colour says in the work view. */
export type Tone = 'sea' | 'port' | 'late';
type Style = {
  water: string;
  /** Two bands of shallow water around the land. */
  shallows: [string, string] | null;
  land: string;
  coast: string;
  grid: string;
  soft: string;
  ink: string;
  paper: string;
  course: string;
  halo: string;
  title: string;
  text: string;
  /** The size of names, lines and port dots. */
  size: number;
  /** The black and white scale along the bottom edge. */
  hasScale: boolean;
  /** Ships as arrows in these colours. Drawn as ships when left out. */
  marks?: Record<Tone, string>;
};

const STYLES: Record<Theme, Style> = {
  chart: {
    water: '#f3f6f2',
    shallows: ['#d9ebee', '#b5dbe4'],
    land: '#f2dda0',
    coast: '#8a7440',
    grid: 'rgba(21,41,76,.17)',
    soft: '#4d5d78',
    ink: INK,
    paper: PAPER,
    course: COURSE,
    halo: 'rgba(255,253,246,.92)',
    title: '"Sora", sans-serif',
    text: '"Space Grotesk", sans-serif',
    size: 1,
    hasScale: true,
  },
  // The colours of the marks are also in app/work.css, for the key.
  work: {
    water: '#d9e3ed',
    shallows: null,
    land: '#fafbfc',
    coast: '#b4bfcb',
    grid: 'rgba(27,36,48,.09)',
    soft: '#56616f',
    ink: '#1b2430',
    paper: '#ffffff',
    course: '#5f86bd',
    halo: 'rgba(255,255,255,.92)',
    title: 'system-ui, sans-serif',
    text: 'system-ui, sans-serif',
    size: 0.78,
    hasScale: false,
    marks: { sea: '#1a56b0', port: '#5b6776', late: '#c0261b' },
  },
};
const BOXES = ['#1e88e5', '#c43d2f', '#f2a33a', '#e8e3d5', '#35a0b8'];
const LANDMARKS: [string, Point][] = [
  ['Bab-el-Mandeb', mercator(43.3, 12.6)],
  ['Suez Canal', mercator(32.5, 30.6)],
  ['Strait of Gibraltar', mercator(-5.5, 35.95)],
];

/** Each ring is a flat list: longitude, latitude, longitude, latitude… */
export function buildCoast(rings: number[][]) {
  const coast = new Path2D();
  rings.forEach((ring) => {
    for (let i = 0; i < ring.length; i += 2) {
      const [x, y] = mercator(ring[i], ring[i + 1]);
      if (i) coast.lineTo(x, y);
      else coast.moveTo(x, y);
    }
    coast.closePath();
  });
  return coast;
}

/** What part of the world is on the canvas: the point `center` sits at `anchor`, in pixels. */
type View = {
  width: number;
  height: number;
  dpr: number;
  scale: number;
  center: Point;
  anchor: Point;
};
const project = ({ scale, center, anchor }: View, q: Point): Point => [
  (q[0] - center[0]) * scale + anchor[0],
  (q[1] - center[1]) * scale + anchor[1],
];

/** Once around the world. The chart repeats, so it can be moved past 180° without an edge. */
const TURN = 360 * DEGREE;
/** The view shifted by whole turns, once for each copy of `from`…`to` that is on the canvas. */
function copies(view: View, from: number, to: number): View[] {
  const left = view.center[0] - view.anchor[0] / view.scale;
  const right = left + view.width / view.scale;
  const views: View[] = [];
  for (let k = Math.ceil((left - to) / TURN); k <= Math.floor((right - from) / TURN); k++) {
    views.push({ ...view, center: [view.center[0] - k * TURN, view.center[1]] });
  }
  return views;
}

/** Water, land, graticule and the degree scale. */
function drawBase(
  c: CanvasRenderingContext2D,
  view: View,
  coast: Path2D | null,
  style: Style = STYLES.chart,
) {
  const { width: w, height: h, dpr, scale, center, anchor } = view;
  const X = (lon: number) => project(view, mercator(lon, 0))[0];
  const Y = (lat: number) => project(view, mercator(0, lat))[1];
  const shown = w / scale / DEGREE;
  const step = shown > 150 ? 30 : shown > 25 ? 10 : 2;
  const west = (center[0] - anchor[0] / scale) / DEGREE;
  /** The multiples of `every` degrees on the canvas, from west to east. */
  const meridians = (every: number) => {
    const first = Math.floor(west / every);
    return Array.from({ length: Math.ceil(shown / every) + 2 }, (_, i) => (first + i) * every);
  };
  const screen = () => c.setTransform(dpr, 0, 0, dpr, 0, 0);

  screen();
  c.setLineDash([]);
  c.fillStyle = style.water;
  c.fillRect(0, 0, w, h);

  // Shallow water, then land, in the colours real charts use.
  if (coast) {
    // The shallows narrow when more of the world is shown.
    const shallows = clamp((scale * 58 * DEGREE) / 1000, 0.35, 1);
    const lands = copies(view, -TURN / 2, TURN / 2);
    const onEach = (paint: () => void) =>
      lands.forEach(({ center: [x, y] }) => {
        const [left, top] = [anchor[0] - x * scale, anchor[1] - y * scale];
        c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * left, dpr * top);
        paint();
      });
    c.lineJoin = 'round';
    style.shallows?.forEach((color, i) =>
      onEach(() => {
        c.strokeStyle = color;
        c.lineWidth = ([46, 20][i] * shallows) / scale;
        c.stroke(coast);
      }),
    );
    onEach(() => {
      c.fillStyle = style.land;
      c.fill(coast);
      c.strokeStyle = style.coast;
      c.lineWidth = 1.1 / scale;
      c.stroke(coast);
    });
    screen();
  }

  // Graticule. Labels are skipped where the lines run too close together.
  const labels = step * DEGREE * scale > 44;
  c.strokeStyle = style.grid;
  c.lineWidth = 1;
  c.fillStyle = style.soft;
  c.font = `500 ${style.hasScale ? 14 : 11}px ${style.text}`;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.beginPath();
  for (const meridian of meridians(step)) {
    const x = X(meridian);
    const lon = ((((meridian + 180) % 360) + 360) % 360) - 180;
    if (x <= 0 || x >= w) continue;
    c.moveTo(x, 0);
    c.lineTo(x, h);
    if (labels) c.fillText(`${Math.abs(lon)}°${lon === -180 || !lon ? '' : lon < 0 ? 'W' : 'E'}`, x + 6, h - (style.hasScale ? 20 : 8));
  }
  for (let lat = step === 30 ? -60 : -80; lat <= 80; lat += step) {
    const y = Y(lat);
    if (y <= 0 || y >= h) continue;
    c.moveTo(0, y);
    c.lineTo(w, y);
    if (labels) c.fillText(`${Math.abs(lat)}°${lat < 0 ? 'S' : lat ? 'N' : ''}`, w - 52, y - 6);
  }
  c.stroke();

  // Black and white degree scale along the bottom edge.
  if (!style.hasScale) return;
  const tick = DEGREE * scale < 2 ? 10 : DEGREE * scale < 6 ? 5 : 1;
  c.fillStyle = PAPER;
  c.fillRect(0, h - 11, w, 11);
  c.fillStyle = INK;
  c.fillRect(0, h - 12, w, 1.5);
  for (const lon of meridians(tick * 2)) {
    c.fillRect(X(lon), h - 11, tick * DEGREE * scale, 11);
  }
}

/** The course: sailed in solid magenta, still to come dashed. */
function drawCourse(
  c: CanvasRenderingContext2D,
  view: View,
  track: Point[],
  { at, next }: Position,
  width = 4,
  color = COURSE,
) {
  const trace = (points: Point[]) => {
    c.beginPath();
    points.forEach((q) => c.lineTo(...project(view, q)));
    c.stroke();
  };
  c.strokeStyle = color;
  c.lineCap = 'round';
  c.lineWidth = width / 2;
  c.setLineDash([3, 9]);
  trace([at, ...track.slice(next)]);
  c.setLineDash([]);
  c.lineWidth = width;
  trace([...track.slice(0, next), at]);
}

function write(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  color = INK,
  halo = STYLES.chart.halo,
) {
  c.font = font;
  c.textBaseline = 'middle';
  c.lineWidth = 5;
  c.strokeStyle = halo;
  c.fillStyle = color;
  c.strokeText(text, x, y);
  c.fillText(text, x, y);
}

function drawPort(
  c: CanvasRenderingContext2D,
  [x, y]: Point,
  radius = 8,
  { paper, course }: Style = STYLES.chart,
) {
  c.beginPath();
  c.arc(x, y, radius, 0, 7);
  c.fillStyle = paper;
  c.fill();
  c.lineWidth = radius * 0.44;
  c.strokeStyle = course;
  c.stroke();
}

function bearing(track: Point[], next: number) {
  const ahead = track[Math.min(next + 3, track.length - 1)];
  const behind = track[Math.max(0, next - 4)];
  return Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]);
}

/** A container ship, seen from above. */
function drawShip(
  c: CanvasRenderingContext2D,
  [x, y]: Point,
  heading: number,
  size: number,
  hull = INK,
) {
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  c.scale(size, size);
  c.beginPath();
  c.moveTo(52, 0);
  c.quadraticCurveTo(40, -13, 24, -13);
  c.lineTo(-44, -13);
  c.lineTo(-48, -9);
  c.lineTo(-48, 9);
  c.lineTo(-44, 13);
  c.lineTo(24, 13);
  c.quadraticCurveTo(40, 13, 52, 0);
  c.closePath();
  c.lineWidth = 6;
  c.strokeStyle = 'rgba(255,253,246,.9)';
  c.stroke();
  c.fillStyle = hull;
  c.fill();
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row < 3; row++) {
      c.fillStyle = BOXES[(col * 3 + row * 2) % 5];
      c.fillRect(-27 + col * 8, -10 + row * 7, 7, 6);
    }
  }
  c.fillStyle = PAPER;
  c.fillRect(-41, -10, 8, 20);
  c.restore();
}

/** An arrow, as on the screens of a traffic centre. */
function drawMark(
  c: CanvasRenderingContext2D,
  [x, y]: Point,
  heading: number,
  size: number,
  color: string,
) {
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  c.scale(size, size);
  c.beginPath();
  c.moveTo(11, 0);
  c.lineTo(-7, -6.5);
  c.lineTo(-4, 0);
  c.lineTo(-7, 6.5);
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 4;
  c.strokeStyle = '#fff';
  c.stroke();
  c.fillStyle = color;
  c.fill();
  c.restore();
}

type Scene = {
  width: number;
  height: number;
  dpr: number;
  coast: Path2D | null;
  course: Course;
  /** Fraction of the course sailed, 0 to 1. */
  sailed: number;
  /** Where the ship sits on the canvas, in pixels. */
  ship: Point;
  /** The ship's bearing in the last frame; it turns gradually. */
  heading: number | null;
  wide: boolean;
};

/** One frame of the home page. Returns the ship's new heading and whether it is still turning. */
export function drawChart(c: CanvasRenderingContext2D, scene: Scene) {
  const { width, height, dpr, coast, course, wide } = scene;
  const { track, stops } = course;
  const position = sail(course, scene.sailed);

  // Long voyages show 58 degrees of longitude; short ones zoom in.
  const longitudes = track.map((q) => q[0]);
  const extent = (Math.max(...longitudes) - Math.min(...longitudes)) / DEGREE;
  const degrees = clamp(extent * 0.58, 12, 58) * (wide ? 1 : 44 / 58);
  const scale = width / (degrees * DEGREE);
  const view: View = { width, height, dpr, scale, center: position.at, anchor: scene.ship };

  drawBase(c, view, coast);
  drawCourse(c, view, track, position);

  LANDMARKS.forEach(([name, q]) => {
    const [x, y] = project(view, q);
    // On small screens the lower part of the chart is behind the text.
    if (wide || y < width * 0.6) write(c, name, x + 20, y + 24, '500 16px "Space Grotesk", sans-serif');
  });
  stops.forEach(({ name, at }, i) => {
    const [x, y] = project(view, at);
    drawPort(c, [x, y]);
    // Arriving, the bow points past the port, so the name sits further out.
    write(c, name, x + (i === stops.length - 1 ? 60 : 20), y - 20, '700 21px "Sora", sans-serif');
  });

  const want = bearing(track, position.next);
  const from = scene.heading ?? want;
  const heading = from + Math.atan2(Math.sin(want - from), Math.cos(want - from)) * 0.16;
  drawShip(c, scene.ship, heading, wide ? 1 : 0.75);
  return { heading, turning: Math.abs(Math.sin(want - heading)) > 0.01 };
}

export type FleetShip = {
  id: string;
  name: string;
  course: Course;
  /** Missing when the ship is not on this voyage at the chosen date. */
  position?: Position;
  tone?: Tone;
};
/** What someone chose to look at, by moving the chart. */
export type Look = { center: Point; scale: number };
type Room = Pick<Fleet, 'width' | 'height' | 'pad'>;

/** The free part of the canvas: its middle and its size. */
const free = ({ width, height, pad }: Room) => {
  const room = [width - pad.left - pad.right, height - pad.top - pad.bottom];
  return { room, anchor: [pad.left + room[0] / 2, pad.top + room[1] / 2] as Point };
};

/** All the continents: from the north of Norway to Cape Horn. */
const NORTH = mercator(0, 76)[1];
const SOUTH = mercator(0, -57)[1];
export function worldLook(size: Room): Look {
  const { room } = free(size);
  return {
    center: mercator(10, 0).map((n, i) => (i ? (NORTH + SOUTH) / 2 : n)) as Point,
    scale: Math.min(room[0] / TURN, room[1] / (SOUTH - NORTH)),
  };
}

/** Keeps the chart between the whole world and a few degrees, and away from the poles. */
export function limitLook({ center, scale }: Look, size: Room): Look {
  const smallest = worldLook(size).scale;
  return {
    center: [center[0], clamp(center[1], NORTH, SOUTH)],
    scale: clamp(scale, smallest, Math.max(smallest, size.width / (6 * DEGREE))),
  };
}

/** Zooms by a factor, keeping what is at one point of the canvas where it is. */
export function zoomLook({ center, scale }: Look, by: number, at: Point, size: Room): Look {
  const { anchor } = free(size);
  const next = limitLook({ center, scale: scale * by }, size).scale;
  const move = (i: 0 | 1) => center[i] + (at[i] - anchor[i]) * (1 / scale - 1 / next);
  return limitLook({ center: [move(0), move(1)], scale: next }, size);
}

type Fleet = {
  width: number;
  height: number;
  dpr: number;
  coast: Path2D | null;
  ships: FleetShip[];
  /** Ports to show even when no voyage calls there. */
  ports?: Course['stops'];
  selected: string | null;
  theme?: Theme;
  /** Fits every voyage when left out. */
  look?: Look | null;
  /** Room to leave for what sits on top of the chart, in pixels. */
  pad: { top: number; right: number; bottom: number; left: number };
  wide: boolean;
};

/** Every voyage on one chart. Returns what is shown, and where each ship is so it can be clicked. */
export function drawFleet(c: CanvasRenderingContext2D, fleet: Fleet) {
  const { width, height, dpr, coast, ships, selected, pad, wide } = fleet;
  const style = STYLES[fleet.theme ?? 'chart'];
  const stops = [...(fleet.ports ?? []), ...ships.flatMap(({ course }) => course.stops)];

  // Fit all the courses in the free part of the canvas.
  const points = [...ships.flatMap(({ course }) => course.track), ...stops.map((stop) => stop.at)];
  const xs = points.map((q) => q[0]);
  const ys = points.map((q) => q[1]);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  const { room, anchor } = free({ width, height, pad });
  // A port alone needs more of its surroundings to be recognised.
  const smallest = (ships.length ? 12 : 30) * DEGREE;
  const look = fleet.look ?? {
    scale: Math.min(
      room[0] / Math.max(right - left, smallest),
      room[1] / Math.max(bottom - top, smallest),
    ),
    center: [(left + right) / 2, (top + bottom) / 2] as Point,
  };
  const view: View = { width, height, dpr, anchor, ...look };
  drawBase(c, view, coast, style);

  // The selected voyage is drawn last, on top; the others fade behind it.
  const order = [...ships].sort((a, b) => Number(a.id === selected) - Number(b.id === selected));
  order.forEach(({ id, course, position }) => {
    c.globalAlpha = selected && id !== selected ? 0.25 : position ? 1 : 0.5;
    const start: Position = { at: course.track[0], next: 1 };
    const reach = course.track.map((q) => q[0]);
    copies(view, Math.min(...reach), Math.max(...reach)).forEach((copy) =>
      drawCourse(c, copy, course.track, position ?? start, (wide ? 3.5 : 2.5) * style.size, style.course),
    );
  });
  c.globalAlpha = 1;

  // Names go in the first spot where they fit on the canvas without covering another one.
  const taken: { x: number; y: number; w: number }[] = [];
  const label = (
    text: string,
    spots: (textWidth: number) => Point[],
    size: number,
    font: string,
    color = style.ink,
    dots: Point[] = [],
  ) => {
    c.font = `700 ${size}px ${font}`;
    const w = c.measureText(text).width;
    const isFree = ([x, y]: Point) =>
      x > 4 &&
      x + w < width - 4 &&
      !dots.some((dot) => dot[0] > x - 8 && dot[0] < x + w + 8 && Math.abs(y - dot[1]) < size / 2 + 6) &&
      !taken.some((t) => x < t.x + t.w + 6 && t.x < x + w + 6 && Math.abs(y - t.y) < size + 3);
    const options = spots(w);
    const [x, y] = options.find(isFree) ?? options[0];
    taken.push({ x, y, w });
    write(c, text, x, y, c.font, color, style.halo);
  };

  /** Where a point is on the canvas: more than once when the world repeats, or not at all. */
  const spotsOf = (q: Point) => copies(view, q[0], q[0]).map((copy) => project(copy, q));
  const ports = stops.reduce((found, { name, at }) => {
    // The same port can be reached from the west or from the east.
    const x = at[0] - TURN * Math.round(at[0] / TURN);
    return found.set(name, spotsOf([x, at[1]]));
  }, new Map<string, Point[]>());
  const above = wide ? 20 : 14;
  const dots = [...ports].flatMap(([name, spots]) => spots.map((at) => ({ name, at })));
  dots.forEach(({ name, at: [x, y] }) => {
    drawPort(c, [x, y], (wide ? 6 : 4) * style.size, style);
    label(
      name,
      (w) => [[x + 8, y - above], [x - w - 8, y - above], [x + 10, y + above], [x - w - 10, y + above]],
      Math.max(11, (wide ? 17 : 13) * style.size),
      style.title,
      style.ink,
      // Not over the dot of another port.
      dots.filter((dot) => dot.name !== name).map((dot) => dot.at),
    );
  });

  const places: { id: string; at: Point }[] = [];
  order.forEach(({ id, course, position, tone = 'sea' }) => {
    if (!position) return;
    spotsOf(position.at).forEach((at) => {
      const heading = bearing(course.track, position.next);
      if (style.marks) drawMark(c, at, heading, id === selected ? 1.4 : 1, style.marks[tone]);
      else drawShip(c, at, heading, wide ? 0.55 : 0.36, id === selected ? COURSE : INK);
      places.push({ id, at });
    });
  });
  const below = wide ? 26 : 18;
  const names = new Map(order.map(({ id, name }) => [id, name]));
  places.forEach(({ id, at: [x, y] }) => {
    label(
      names.get(id) ?? '',
      (w) => [[x + 12, y + below], [x - w - 12, y + below], [x + 12, y - below], [x - w - 12, y - below], [x + 12, y + below + 19]],
      Math.max(11, (wide ? 15 : 12) * style.size),
      style.text,
      id === selected ? (style.marks?.sea ?? COURSE) : style.ink,
      // Not over another ship.
      places.filter((other) => other.at[0] !== x || other.at[1] !== y).map((other) => other.at),
    );
  });
  return { places, look };
}
