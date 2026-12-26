
import {describe,expect,it} from 'vitest';
import {previousMonthCutoff} from '../../apps/server/src/modules/dashboard/revenue.js';
import {periodBounds} from '../../apps/server/src/modules/dashboard/chart.js';

describe('dashboard periods in Vietnam',()=>{
  it('cuts exactly at midnight and uses the full previous day',()=>{
    const at=new Date('2026-12-31T17:00:00Z');
    expect(periodBounds('TODAY',at)).toMatchObject({from:'2027-01-01',to:'2027-01-01',upper:at});
    expect(periodBounds('YESTERDAY',at)).toMatchObject({from:'2026-12-31',to:'2026-12-31',upper:at});
    expect(periodBounds('LAST_7_DAYS',at).from).toBe('2026-12-26');
  });
  it('ends at the next month boundary for February in leap years',()=>{
    const at=new Date('2028-03-07T09:15:00+07:00');
    expect(periodBounds('LAST_MONTH',at)).toEqual({from:'2028-02-01',to:'2028-02-29',upper:new Date('2028-03-01T00:00:00+07:00')});
    expect(periodBounds('THIS_MONTH',at)).toMatchObject({from:'2028-03-01',to:'2028-03-07',upper:at});
  });
});

describe('dashboard prior month comparison AC-DASH-041',()=>{
  it.each([
    ['2027-03-31T09:15:00+07:00','2027-03-01T00:00:00+07:00'],
    ['2028-03-31T09:15:00+07:00','2028-03-01T00:00:00+07:00'],
    ['2027-03-07T09:15:00+07:00','2027-02-07T09:15:00+07:00'],
    ['2027-02-28T09:15:00+07:00','2027-01-28T09:15:00+07:00'],
    ['2027-01-01T00:00:00+07:00','2026-12-01T00:00:00+07:00'],
  ])('compares %s to %s',(at,cutoff)=>expect(previousMonthCutoff(new Date(at))).toEqual(new Date(cutoff)));
});
