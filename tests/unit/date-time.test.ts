import { expect, test } from 'vitest';
import { dateTimeSecondsVn, dateTimeVn, dateVn } from '../../apps/web/src/shared/date-time.js';

test('every screen writes the day first in shop time', () => {
  const at = new Date('2026-12-28T07:40:05Z');
  expect(dateVn.format(at)).toBe('28/12/2026');
  expect(dateTimeVn.format(at)).toBe('28/12/2026 14:40');
  expect(dateTimeSecondsVn.format(at)).toBe('28/12/2026 14:40:05');
  expect(dateTimeVn.format(new Date('2026-12-31T17:05:00Z'))).toBe('01/01/2027 00:05');
});
