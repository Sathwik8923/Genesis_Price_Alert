import { formatPrice, timeAgo } from './utils';

describe('formatPrice', () => {
  test('uses Indian digit grouping', () => {
    expect(formatPrice(57069)).toBe('₹57,069');
    expect(formatPrice(129999)).toBe('₹1,29,999');
    expect(formatPrice(999)).toBe('₹999');
  });
  test('accepts numeric strings, rejects junk', () => {
    expect(formatPrice('24244')).toBe('₹24,244');
    expect(formatPrice(undefined)).toBe('—');
    expect(formatPrice('abc')).toBe('—');
  });
});

describe('timeAgo', () => {
  const ago = (ms) => new Date(Date.now() - ms).toISOString();
  test('buckets', () => {
    expect(timeAgo(ago(10 * 1000))).toBe('just now');
    expect(timeAgo(ago(5 * 60000))).toBe('5 min ago');
    expect(timeAgo(ago(3 * 3600000))).toBe('3 h ago');
    expect(timeAgo(ago(24 * 3600000))).toBe('1 day ago');
    expect(timeAgo(ago(49 * 3600000))).toBe('2 days ago');
  });
  test('bad input -> empty', () => expect(timeAgo('not a date')).toBe(''));
});
