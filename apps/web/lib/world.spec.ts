import { mercator, plotCourse } from './course';
import { limitLook, worldLook, zoomLook } from './draw-chart';
import type { Voyage } from './types';

const size = { width: 1400, height: 800, pad: { top: 150, right: 90, bottom: 70, left: 440 } };
const port = (name: string, longitude: number, latitude: number) => ({
  id: name,
  locode: name,
  name,
  country: 'XX',
  longitude,
  latitude,
});
const sailTo = (...ports: ReturnType<typeof port>[]) =>
  plotCourse({ portCalls: ports.map((p) => ({ port: p })) } as unknown as Voyage, (name) => name);

describe('the world chart', () => {
  it('crosses the Pacific between Japan and America, both ways', () => {
    const tokyo = port('Tokyo', 139.8, 35.6);
    const losAngeles = port('Los Angeles', -118.3, 33.7);
    const width = (course: ReturnType<typeof sailTo>) => {
      const xs = course.track.map((q) => (q[0] * 180) / Math.PI);
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(width(sailTo(tokyo, losAngeles))).toBeCloseTo(101.9);
    expect(width(sailTo(losAngeles, tokyo))).toBeCloseTo(101.9);
    expect(width(sailTo(tokyo, losAngeles, tokyo))).toBeCloseTo(101.9);
    expect(width(sailTo(port('Sydney', 151.2, -33.9), port('Santos', -46.3, -24)))).toBeCloseTo(
      162.5,
    );
  });

  it('keeps the point under the pointer in place while zooming', () => {
    const look = { center: mercator(20, 30), scale: 400 };
    const at: [number, number] = [900, 500];
    const under = ({ center, scale }: typeof look) => [
      center[0] + (at[0] - 875) / scale,
      center[1] + (at[1] - 440) / scale,
    ];
    const zoomed = zoomLook(look, 1.8, at, size);
    expect(zoomed.scale).toBeCloseTo(720);
    expect(under(zoomed)[0]).toBeCloseTo(under(look)[0]);
    expect(under(zoomed)[1]).toBeCloseTo(under(look)[1]);
  });

  it('stops at the whole world, at a few degrees, and at the poles', () => {
    const world = worldLook(size);
    expect(zoomLook(world, 0.1, [0, 0], size).scale).toBe(world.scale);
    expect(limitLook({ center: [0, 0], scale: 1e9 }, size).scale).toBeCloseTo(
      1400 / ((6 * Math.PI) / 180),
    );
    const [, north] = limitLook({ center: [0, -99], scale: 400 }, size).center;
    expect(north).toBeCloseTo(mercator(0, 76)[1]);
  });
});
