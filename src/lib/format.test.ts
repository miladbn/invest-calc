import { describe, expect, it } from 'vitest';
import { formatCompact, formatDecimal, formatNumber } from './format';

describe('formatting', () => {
  it('formats whole numbers with Persian digits and separators', () => {
    expect(formatNumber(302_154_580n)).toBe('۳۰۲٬۱۵۴٬۵۸۰');
  });
  it('keeps decimals for million amounts and percentages', () => {
    expect(formatDecimal(2.5)).toBe('۲٫۵');
    expect(formatDecimal(0.33)).toBe('۰٫۳۳');
    expect(formatDecimal(1.234567)).toBe('۱٫۲۳۴۵۶۷');
    expect(formatDecimal(3)).toBe('۳');
  });
  it('makes large amounts readable', () => {
    expect(formatCompact(302_154_580n)).toBe('۳۰۲ میلیون');
    expect(formatCompact(18_130_743_808n)).toBe('۱۸٫۱ میلیارد');
  });
});
