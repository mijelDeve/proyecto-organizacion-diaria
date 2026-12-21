import { describe, expect, it } from 'vitest';
import { positionBetween, topPosition } from './task-position';

describe('posición en el kanban', () => {
  it('usa el punto medio entre dos vecinas', () => {
    expect(positionBetween(1024, 2048)).toBe(1536);
  });

  it('con una sola vecina usa su posición más o menos 1024', () => {
    expect(positionBetween(1024, null)).toBe(2048);
    expect(positionBetween(null, 1024)).toBe(0);
  });

  it('devuelve null si no queda espacio', () => {
    expect(positionBetween(1, 1)).toBeNull();
    expect(positionBetween(1, 1 + Number.EPSILON)).toBeNull();
  });

  it('coloca al inicio de la columna', () => {
    expect(topPosition(null)).toBe(0);
    expect(topPosition(-1024)).toBe(-2048);
  });
});
