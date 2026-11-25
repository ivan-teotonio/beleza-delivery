import { describe, expect, it } from 'vitest';
import { rotaInicial } from './routes';

describe('rotaInicial', () => {
  it('envia contas incompletas para escolher o tipo', () => {
    expect(rotaInicial('incompleto', false)).toBe('/escolher-tipo');
  });

  it('mantém a rota dos demais perfis', () => {
    expect(rotaInicial('admin', false)).toBe('/aprovacoes');
    expect(rotaInicial('cliente', false)).toBe('/inicio');
  });
});
