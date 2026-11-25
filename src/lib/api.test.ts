import type { Session } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from './supabase';
import { AppError } from './errors';
import {
  definirTipoConta,
  enviarCodigo,
  sairDeTodosOsDispositivos,
  verificarCodigo,
} from './api';

vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      signInWithOtp: vi.fn(),
      verifyOtp: vi.fn(),
      getSession: vi.fn(),
      signOut: vi.fn(),
    },
    rpc: vi.fn(),
  },
  SUPABASE_URL: 'https://projeto.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key',
}));

const sessao = { access_token: 'access-token' } as unknown as Session;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(supabase.auth.signInWithOtp).mockResolvedValue({ data: {}, error: null } as never);
  vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({
    data: { session: sessao, user: null },
    error: null,
  } as never);
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: { session: sessao },
    error: null,
  } as never);
  vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null } as never);
  vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: null } as never);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('api de OTP', () => {
  it('enviarCodigo normaliza o e-mail e envia sem senha ou metadata', async () => {
    await enviarCodigo(' Ana@Exemplo.COM ');

    expect(supabase.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@exemplo.com',
      options: { shouldCreateUser: true },
    });
  });

  it('enviarCodigo retorna o instante do envio', async () => {
    const antes = Date.now();

    const { enviadoEmMs } = await enviarCodigo('ana@exemplo.com');

    const depois = Date.now();
    expect(enviadoEmMs).toEqual(expect.any(Number));
    expect(enviadoEmMs).toBeGreaterThanOrEqual(antes);
    expect(enviadoEmMs).toBeLessThanOrEqual(depois);
  });

  it('verificarCodigo envia o código normalizado e retorna a sessão', async () => {
    const resultado = await verificarCodigo(' Ana@Exemplo.COM ', ' 123456 ');

    expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'ana@exemplo.com',
      token: '123456',
      type: 'email',
    });
    expect(resultado).toBe(sessao);
  });

  it('verificarCodigo traduz erro de código inválido', async () => {
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({
      data: { session: null, user: null },
      error: { message: 'Invalid OTP' },
    } as never);

    await expect(verificarCodigo('ana@exemplo.com', '123456')).rejects.toBeInstanceOf(AppError);
    await expect(verificarCodigo('ana@exemplo.com', '123456')).rejects.toThrow(
      'Código incorreto. Confira os 6 dígitos e tente novamente.',
    );
  });

  it('verificarCodigo exige novo código quando não há sessão', async () => {
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({
      data: { session: null, user: null },
      error: null,
    } as never);

    await expect(verificarCodigo('ana@exemplo.com', '123456')).rejects.toMatchObject({
      name: 'AppError',
      message: 'Não foi possível entrar. Solicite um novo código.',
    });
  });

  it('definirTipoConta chama a RPC com o tipo escolhido', async () => {
    await definirTipoConta('cliente');

    expect(supabase.rpc).toHaveBeenCalledWith('definir_tipo_conta', { p_tipo: 'cliente' });
  });

  it('sairDeTodosOsDispositivos preserva o logout global do remoto', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    await sairDeTodosOsDispositivos();

    expect(fetchMock).toHaveBeenCalledWith(
      `${SUPABASE_URL}/auth/v1/logout?scope=global`,
      {
        method: 'POST',
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer access-token' },
      },
    );
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('sairDeTodosOsDispositivos registra a causa do fetch no modo dev', async () => {
    const causa = new Error('Failed to fetch');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(causa));
    vi.stubGlobal('__DEV__', true);
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(sairDeTodosOsDispositivos()).rejects.toThrow(
      'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
    );
    expect(aviso).toHaveBeenCalledWith('[api] fetch falhou (logout global):', causa);
  });
});
