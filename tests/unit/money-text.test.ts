import { describe, expect, it } from 'vitest';
import { moneyText, readMoney } from '../../apps/web/src/shared/money-text.js';

describe('ô tiền VND', () => {
  it('hiện dấu chấm phân nhóm và dấu phẩy thập phân', () => {
    expect(moneyText('')).toBe('');
    expect(moneyText('1500000')).toBe('1.500.000');
    expect(moneyText('12500.75')).toBe('12.500,75');
    expect(moneyText('12500.')).toBe('12.500,');
    expect(moneyText('12500,75')).toBe('12.500,75');
  });
  it('chỉ trả chữ số khi ô không nhận số lẻ', () => {
    expect(readMoney('1.500.000')).toBe('1500000');
    expect(readMoney('007')).toBe('7');
    expect(readMoney('')).toBe('');
    expect(readMoney('1,5')).toBeNull();
    expect(readMoney('-1')).toBeNull();
    expect(readMoney('1234', { digits: 3 })).toBeNull();
  });
  it('không biến dấu chấm phân nhóm đang gõ thành số lẻ', () => {
    expect(readMoney('1.5005', { decimals: 6 })).toBe('15005');
    expect(readMoney('1.500', { decimals: 6, whole: true })).toBe('1500');
    expect(readMoney('1500.5', { decimals: 6, whole: true })).toBe('1500.5');
    expect(readMoney('1500.5', { whole: true })).toBe('15005');
  });
  it('đọc số lẻ sau dấu phẩy và chặn quá số chữ số cho phép', () => {
    expect(readMoney('12.500,75', { decimals: 6 })).toBe('12500.75');
    expect(readMoney(',5', { decimals: 6 })).toBe('0.5');
    expect(readMoney('1,2345678', { decimals: 6 })).toBeNull();
    expect(readMoney('1,2,3', { decimals: 6 })).toBeNull();
  });
});
