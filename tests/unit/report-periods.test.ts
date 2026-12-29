import { describe, expect, it } from 'vitest';
import { periodRange } from '../../apps/web/src/features/reports/report-periods.js';
import { distinctLabels } from '../../apps/web/src/shared/distinct-labels.js';

describe('kỳ chọn nhanh của báo cáo', () => {
  const late = Date.parse('2026-12-31T18:30:00Z'); // 01:30 ngày 01/01/2027 giờ Việt Nam
  it('tính theo ngày Việt Nam, kể cả khi qua năm mới', () => {
    expect(periodRange('today', late)).toEqual({ from: '2027-01-01', to: '2027-01-01' });
    expect(periodRange('yesterday', late)).toEqual({ from: '2026-12-31', to: '2026-12-31' });
    expect(periodRange('week', late)).toEqual({ from: '2026-12-26', to: '2027-01-01' });
    expect(periodRange('month', late)).toEqual({ from: '2027-01-01', to: '2027-01-01' });
    expect(periodRange('previous', late)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });
  it('lấy đủ tháng trước khi tháng đó ngắn hơn', () => {
    expect(periodRange('previous', Date.parse('2028-03-31T05:00:00Z'))).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });
});

it('chỉ gắn mã khi trùng tên', () => {
  expect(distinctLabels([{ id: 'aaaa1111', label: 'An' }, { id: 'bbbb2222', label: 'An' }, { id: 'cccc3333', label: 'Bình' }]))
    .toEqual([{ id: 'aaaa1111', label: 'An (aaaa)' }, { id: 'bbbb2222', label: 'An (bbbb)' }, { id: 'cccc3333', label: 'Bình' }]);
});

it('171.8 extends only the colliding seller ID prefix, without renaming unique labels', () => {
  expect(distinctLabels([{id:'aaaa1111',label:'An'},{id:'aaaa2222',label:'An'},{id:'bbbb3333',label:'An'},{id:'cccc4444',label:'Bình'}]))
    .toEqual([{id:'aaaa1111',label:'An (aaaa1)'},{id:'aaaa2222',label:'An (aaaa2)'},{id:'bbbb3333',label:'An (bbbb)'},{id:'cccc4444',label:'Bình'}]);
});

it('179.1 Tuần này luôn từ thứ Hai đến Chủ nhật theo VN, giữ 7 ngày qua',()=>{
  const range=(time:string)=>periodRange('thisWeek',Date.parse(time));
  expect(range('2026-12-05T02:00:00Z')).toEqual({from:'2026-11-30',to:'2026-12-06'});
  expect(range('2026-11-29T17:00:00Z')).toEqual({from:'2026-11-30',to:'2026-12-06'});
  expect(range('2026-12-06T16:59:59Z')).toEqual({from:'2026-11-30',to:'2026-12-06'});
  expect(range('2026-12-06T17:00:00Z')).toEqual({from:'2026-12-07',to:'2026-12-13'});
  expect(range('2026-12-31T17:00:00Z')).toEqual({from:'2026-12-28',to:'2027-01-03'});
  expect(periodRange('week',Date.parse('2026-12-05T02:00:00Z'))).toEqual({from:'2026-11-29',to:'2026-12-05'});
});
