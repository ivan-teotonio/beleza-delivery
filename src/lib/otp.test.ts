import { describe, expect, it } from 'vitest';
import {
  OTP_TAMANHO,
  OTP_VALIDADE_SEGUNDOS,
  REENVIO_INTERVALO_SEGUNDOS,
  aoDigitarCodigo,
  codigoValido,
  formatarContador,
  normalizarCodigo,
  podeReenviar,
  segundosRestantes,
} from './otp';

describe('helpers OTP', () => {
  it('usa 6 dígitos, validade de 4800 s e reenvio mínimo de 60 s', () => {
    expect(OTP_TAMANHO).toBe(6);
    expect(OTP_VALIDADE_SEGUNDOS).toBe(4800);
    expect(REENVIO_INTERVALO_SEGUNDOS).toBe(60);
  });

  it('normaliza o código para até 6 dígitos', () => {
    expect(normalizarCodigo('1a2-3 4\n5 6 7')).toBe('123456');
  });

  it('repassa ao estado somente os dígitos digitados', () => {
    const valores: string[] = [];
    aoDigitarCodigo((valor) => valores.push(valor))('1a2-3 4\n5 6 7');
    expect(valores).toEqual(['123456']);
  });

  it('valida somente códigos de 6 dígitos', () => {
    expect(codigoValido('123456')).toBe(true);
    expect(codigoValido('12345')).toBe(false);
  });

  it('calcula segundos restantes dentro da validade e após expiração', () => {
    const t = 1_700_000_000_000;
    expect(segundosRestantes(t, t + 4800000)).toBe(0);
    expect(segundosRestantes(t, t + 1000)).toBe(4799);
  });

  it('só permite reenvio após 60 segundos', () => {
    const t = 1_700_000_000_000;
    expect(podeReenviar(t, t + 59000)).toBe(false);
    expect(podeReenviar(t, t + 60000)).toBe(true);
  });

  it('formata o contador em MM:SS sem limitar minutos a 59', () => {
    expect(formatarContador(4800)).toBe('80:00');
    expect(formatarContador(45)).toBe('00:45');
  });
});
