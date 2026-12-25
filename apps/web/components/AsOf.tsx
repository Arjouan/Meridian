import { isDemo } from '@/lib/demo';
import { moment } from '@/lib/format';

/** When this page read its data, so a screen left open is not mistaken for the current state. */
export const AsOf = () => !isDemo && <p className="as-of">Data as of {moment(Date.now())} UTC</p>;
