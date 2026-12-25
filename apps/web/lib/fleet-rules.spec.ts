import { position } from './format';
import { cleanImo, describeUse, imoWarning, isLocode, parseAngle } from './fleet-rules';

describe('fleet rules', () => {
  it('checks the last digit of IMO numbers', () => {
    for (const imo of ['9703291', '9454436', '9811000', '9321483']) expect(imoWarning(imo)).toBeNull();
    expect(imoWarning('9703219')).toMatch(/970321 normally ends in \d, not 9/);
    expect(imoWarning('970')).toBeNull();
    expect(cleanImo('IMO 9703291')).toBe('9703291');
  });

  it('knows a LOCODE', () => {
    expect(isLocode('NLRTM')).toBe(true);
    expect(isLocode('NLRT')).toBe(false);
    expect(isLocode('N1RTM')).toBe(false);
  });

  it.each([
    ['51.95', 'latitude', 51.95],
    ['51,95', 'latitude', 51.95],
    ['-33.9', 'latitude', -33.9],
    ['33.9 S', 'latitude', -33.9],
    ['51°57′ N', 'latitude', 51.95],
    ["51 57 N", 'latitude', 51.95],
    ['51°57\'30" N', 'latitude', 51.958333],
    ['4.14e', 'longitude', 4.14],
    ['179°59′ W', 'longitude', -179.983333],
    ['0', 'longitude', 0],
  ] as const)('reads %s as a %s', (typed, kind, expected) => {
    expect(parseAngle(typed, kind)).toBe(expected);
  });

  it.each([
    ['', 'latitude'],
    ['north', 'latitude'],
    ['95', 'latitude'],
    ['181', 'longitude'],
    ['4.14 E', 'latitude'],
    ['51.95 N', 'longitude'],
    ['-51 N', 'latitude'],
    ['51°75′ N', 'latitude'],
    ['51.95, 4.14', 'latitude'],
  ] as const)('refuses %p as a %s', (typed, kind) => {
    expect(parseAngle(typed, kind)).toBeNull();
  });

  it('reads back the positions the app itself shows', () => {
    const [latitude, longitude] = position(-33.95, 18.4).split(', ');
    expect(parseAngle(latitude, 'latitude')).toBeCloseTo(-33.95);
    expect(parseAngle(longitude, 'longitude')).toBeCloseTo(18.4);
  });

  it('says what still uses a record', () => {
    expect(describeUse(0, 0)).toBeNull();
    expect(describeUse(2, 1)).toBe('2 voyages and 1 container');
  });
});
