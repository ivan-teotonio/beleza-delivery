import { describe, it, expect } from 'vitest';
import { concluirVerificacao } from './fluxo-otp';
import type { PerfilUsuario } from './types';

const perfilCliente: PerfilUsuario = {
  usuario: {
    id: 'u1',
    tipo: 'cliente',
    email: 'cliente@example.com',
    ativo: true,
    criado_em: '2026-11-24T00:00:00Z',
    atualizado_em: '2026-11-24T00:00:00Z',
  },
  cliente: null,
  profissional: null,
  endereco: null,
  endereco_lat: null,
  endereco_lng: null,
  profissional_lat: null,
  profissional_lng: null,
};

describe('concluirVerificacao', () => {
  it('propaga a falha de verificação sem navegar', async () => {
    const falha = new Error('Código incorreto.');
    const destinos: string[] = [];

    await expect(
      concluirVerificacao('cliente@example.com', '123456', {
        verificarCodigo: async () => {
          throw falha;
        },
        meuPerfil: async () => perfilCliente,
        recarregarPerfil: async () => undefined,
        navegar: (rota: string) => {
          destinos.push(rota);
        },
      }),
    ).rejects.toBe(falha);

    expect(destinos).toEqual([]);
  });

  it('falha do perfil após código aceito navega para / sem rejeitar', async () => {
    const destinos: string[] = [];

    await expect(
      concluirVerificacao('cliente@example.com', '123456', {
        verificarCodigo: async () => undefined,
        meuPerfil: async () => {
          throw new Error('RPC meu_perfil falhou');
        },
        recarregarPerfil: async () => undefined,
        navegar: (rota: string) => {
          destinos.push(rota);
        },
      }),
    ).resolves.toBeUndefined();

    expect(destinos).toEqual(['/']);
  });

  it('sucesso navega para a rota inicial do cliente', async () => {
    const destinos: string[] = [];

    await concluirVerificacao('cliente@example.com', '123456', {
      verificarCodigo: async () => undefined,
      meuPerfil: async () => perfilCliente,
      recarregarPerfil: async () => undefined,
      navegar: (rota: string) => {
        destinos.push(rota);
      },
    });

    expect(destinos).toEqual(['/inicio']);
  });
});
