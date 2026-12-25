import { changed, checkDigit, cleanNumber, isNumber, numberWarning, placeWarning } from './container-rules';

describe('container rules', () => {
  it('works out the check digit of real container numbers', () => {
    // The first is the example in the ISO 6346 standard.
    for (const number of ['CSQU3054383', 'MSKU9070323', 'TGHU3456780']) {
      expect(checkDigit(number)).toBe(Number(number[10]));
    }
  });

  it('accepts a number typed the way it is painted on the container', () => {
    expect(cleanNumber(' csqu 305438-3')).toBe('CSQU3054383');
    expect(isNumber('CSQU3054383')).toBe(true);
    expect(isNumber('CSQX3054383')).toBe(false);
    expect(isNumber('CSQU305438')).toBe(false);
  });

  it('warns about a wrong check digit, once the number is complete', () => {
    expect(numberWarning('CSQU3054383')).toBeNull();
    expect(numberWarning('CSQU305')).toBeNull();
    expect(numberWarning('CSQU3054338')).toMatch(/normally ends in \d, not 8/);
  });

  it('warns when the status does not fit the place', () => {
    expect(placeWarning('IN_TRANSIT', '', '')).toMatch(/no vessel/);
    expect(placeWarning('IN_YARD', '', '')).toMatch(/no port/);
    expect(placeWarning('DISCHARGED', 'v', 'p')).toMatch(/off the ship/);
    expect(placeWarning('IN_TRANSIT', 'v', '')).toBeNull();
    expect(placeWarning('LOADED', 'v', 'p')).toBeNull();
  });

  it('sends only what changed', () => {
    expect(changed({ status: 'EMPTY', vesselId: 'v' }, { status: 'EMPTY', vesselId: null as never })).toEqual({
      vesselId: null,
    });
  });
});
