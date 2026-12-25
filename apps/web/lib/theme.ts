import { isDemo } from './demo';

/** The two looks of the app: "chart" is a nautical chart, "work" is plain and dense. */
export type Theme = 'chart' | 'work';

/** What people see until they choose: the app is a tool, the demo is a showcase. */
export const DEFAULT_THEME: Theme = isDemo ? 'chart' : 'work';

export const KEY = 'meridian-theme';

/** Runs before the first paint, so that a page never flashes in the other look. */
export const THEME_SCRIPT = `try{const t=localStorage.getItem('${KEY}');if(t==='work'||t==='chart')document.documentElement.dataset.theme=t}catch{}`;
