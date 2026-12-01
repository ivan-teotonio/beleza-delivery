import { describe, expect, it } from 'vitest';
import { colors, minTouchTarget, typography } from './index';

function luminancia(hex: string): number {
  const corpo = hex.replace('#', '');
  const canais = [0, 2, 4].map((inicio) => {
    const valor = Number.parseInt(corpo.slice(inicio, inicio + 2), 16) / 255;
    return valor <= 0.03928 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

function contraste(hexA: string, hexB: string): number {
  const a = luminancia(hexA);
  const b = luminancia(hexB);
  const claro = Math.max(a, b);
  const escuro = Math.min(a, b);
  return Math.round(((claro + 0.05) / (escuro + 0.05)) * 100) / 100;
}

describe('tokens de borda', () => {
  it('usa borda forte com contraste de texto em superfície clara', () => {
    expect(colors.borderStrong).toBe('#A8BFA1');
    expect(contraste(colors.borderStrong, colors.surface)).toBeGreaterThanOrEqual(1.5);
    expect(contraste(colors.borderStrong, colors.surfaceAlt)).toBeGreaterThanOrEqual(1.5);
  });

  it('usa borda primária visível sobre o fundo suave', () => {
    expect(colors.primaryBorder).toBe('#E6B7A8');
    expect(contraste(colors.primaryBorder, colors.primarySoft)).toBeGreaterThanOrEqual(1.5);
  });

  it('mantém a borda comum como divisor decorativo', () => {
    expect(colors.border).toBe('#E6DCD7');
    expect(contraste(colors.border, colors.surface)).toBeLessThan(2);
  });
});

describe('escala tipográfica', () => {
  it('eleva caption e label para leitura sem esforço', () => {
    expect(typography.caption.fontSize).toBe(14);
    expect(typography.caption.lineHeight).toBe(20);
    expect(typography.label.fontSize).toBe(15);
    expect(typography.label.lineHeight).toBe(21);
  });

  it('mantém o corpo e o botão inalterados', () => {
    expect(typography.body.fontSize).toBe(16);
    expect(typography.button.fontSize).toBe(16);
  });
});

describe('identidade preservada', () => {
  it('mantém a paleta de marca', () => {
    expect(colors.primary).toBe('#C96F56');
    expect(colors.bg).toBe('#F7F3EF');
    expect(colors.secondary).toBe('#8F9E82');
  });

  it('mantém texto legível e alvo de toque de 48 dp', () => {
    expect(contraste(colors.text, colors.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(colors.textMuted, colors.surfaceAlt)).toBeGreaterThanOrEqual(4.5);
    expect(minTouchTarget).toBe(48);
  });
});
