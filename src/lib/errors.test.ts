import { describe, it, expect } from 'vitest';
import { mensagemErro } from './errors';

describe('erros de OTP', () => {
  it('traduz código expirado', () => {
    expect(mensagemErro('OTP expired')).toBe('O código expirou. Solicite um novo código.');
  });

  it('traduz código incorreto', () => {
    expect(mensagemErro('Invalid OTP')).toBe('Código incorreto. Confira os 6 dígitos e tente novamente.');
  });

  it('traduz limite de tentativas', () => {
    expect(mensagemErro('email rate limit exceeded')).toBe(
      'Muitas tentativas em pouco tempo. Aguarde e tente novamente.',
    );
  });

  it('traduz o limite real do Supabase (status 429) para português', () => {
    const erro = {
      status: 429,
      message: 'For security purposes, you can only request this after 60 seconds.',
    };
    expect(mensagemErro(erro)).toBe('Muitas tentativas em pouco tempo. Aguarde e tente novamente.');
  });

  it('traduz a frase real do GoTrue mesmo sem status', () => {
    expect(mensagemErro('For security purposes, you can only request this after 60 seconds.')).toBe(
      'Muitas tentativas em pouco tempo. Aguarde e tente novamente.',
    );
  });

  it('traduz status 429 também em instância de Error', () => {
    const erro = Object.assign(new Error('request throttled'), { status: 429 });
    expect(mensagemErro(erro)).toBe('Muitas tentativas em pouco tempo. Aguarde e tente novamente.');
  });

  it('traduz credenciais inválidas para solicitação de novo código', () => {
    expect(mensagemErro('invalid login credentials')).toBe('Não foi possível entrar. Solicite um novo código.');
  });

  it('dá precedência ao limite de tentativas sobre código expirado', () => {
    expect(mensagemErro('email rate limit exceeded. OTP expired')).toBe(
      'Muitas tentativas em pouco tempo. Aguarde e tente novamente.',
    );
  });

  it('dá precedência ao status 429 sobre código inválido', () => {
    expect(mensagemErro({ status: 429, message: 'Invalid OTP' })).toBe(
      'Muitas tentativas em pouco tempo. Aguarde e tente novamente.',
    );
  });

  it('traduz a frase do GoTrue para código expirado', () => {
    expect(mensagemErro('Invalid or expired token')).toBe(
      'O código expirou. Solicite um novo código.',
    );
  });

  it('dá precedência ao limite de tentativas sobre token inválido ou expirado', () => {
    expect(mensagemErro('email rate limit exceeded: Invalid or expired token')).toBe(
      'Muitas tentativas em pouco tempo. Aguarde e tente novamente.',
    );
  });
});
