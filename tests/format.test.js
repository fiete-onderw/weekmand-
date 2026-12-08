import { describe, it, expect } from 'vitest';
import { amountInput, formatKm, euro } from '../src/format.js';

describe('getallen in Nederlandse notatie (Intl)', () => {
  it('amountInput schrijft een bedrag zoals je het typt', () => {
    expect(amountInput(2.5)).toBe('2,50');
    expect(amountInput(1234.5)).toBe('1234,50'); // geen punt voor duizendtallen in een invoerveld
    expect(amountInput(80)).toBe('80,00');
    expect(amountInput(80, { trimWhole: true })).toBe('80');
    expect(amountInput(80.5, { trimWhole: true })).toBe('80,50');
  });

  it('formatKm rondt af op één decimaal met een komma', () => {
    expect(formatKm(0.43)).toBe('0,4 km');
    expect(formatKm(1)).toBe('1,0 km');
    expect(formatKm(2.96)).toBe('3,0 km');
  });

  it('euro houdt € en bedrag bij elkaar', () => {
    expect(euro(3.5)).toMatch(/^€\s3,50$/);
  });
});
