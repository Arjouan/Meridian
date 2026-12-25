// The public demo is a static copy of the site: it shows the sample data and has no API behind it.
export const isDemo = process.env.NEXT_PUBLIC_DEMO === '1';

/** The demo stays on the day its sample voyages were written for, so they never look out of date. */
const SAMPLE_DAY = Date.UTC(2026, 11, 25, 9);

export const currentTime = () => (isDemo ? SAMPLE_DAY : Date.now());

/** The overview is the app's first screen. The public demo opens on the showcase instead. */
export const OVERVIEW = isDemo ? '/overview' : '/';
