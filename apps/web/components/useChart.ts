import { useEffect, useState, type RefObject } from 'react';
import { buildCoast } from '@/lib/draw-chart';

/** Loads the coastline, and changes `paint` when fonts arrive or the canvas changes size. */
export function useChart(canvas: RefObject<HTMLCanvasElement>) {
  const [coast, setCoast] = useState<Path2D | null>(null);
  const [paint, setPaint] = useState(0);
  useEffect(() => {
    let live = true;
    const repaint = () => live && setPaint((n) => n + 1);
    import('@/lib/coastline.json').then((rings) => live && setCoast(buildCoast(rings.default)));
    Promise.all([
      document.fonts.load('700 17px "Sora"'),
      document.fonts.load('700 15px "Space Grotesk"'),
    ]).then(repaint, repaint);
    const resizer = new ResizeObserver(repaint);
    if (canvas.current) resizer.observe(canvas.current);
    return () => {
      live = false;
      resizer.disconnect();
    };
  }, [canvas]);
  return { coast, paint };
}

/** Matches the canvas resolution to its size on screen. */
export function fitCanvas(surface: HTMLCanvasElement) {
  const width = surface.clientWidth;
  const height = surface.clientHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (surface.width !== Math.round(width * dpr) || surface.height !== Math.round(height * dpr)) {
    surface.width = Math.round(width * dpr);
    surface.height = Math.round(height * dpr);
  }
  return { width, height, dpr };
}
