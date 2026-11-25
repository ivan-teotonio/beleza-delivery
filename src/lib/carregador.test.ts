import { describe, it, expect, vi } from 'vitest';
import { criarCarregadorCoalescido } from './carregador';

function defer<T>() {
  let resolver!: (valor: T) => void;
  const promise = new Promise<T>((resolve) => {
    resolver = resolve;
  });
  return { promise, resolver };
}

async function jaResolveu(promise: Promise<unknown>): Promise<boolean> {
  return Promise.race([
    promise.then(() => true, () => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 0)),
  ]);
}

describe('criarCarregadorCoalescido', () => {
  it('coalesce duas chamadas concorrentes em uma única busca', async () => {
    const busca = defer<string>();
    const buscar = vi.fn(() => busca.promise);
    const { carregar } = criarCarregadorCoalescido(buscar);

    const primeira = carregar();
    const segunda = carregar();

    expect(buscar).toHaveBeenCalledTimes(1);
    expect(await jaResolveu(primeira)).toBe(false);
    expect(await jaResolveu(segunda)).toBe(false);

    busca.resolver('perfil');
    await Promise.all([primeira, segunda]);

    expect(await jaResolveu(primeira)).toBe(true);
    expect(await jaResolveu(segunda)).toBe(true);
  });

  it('recarregar drena a busca em andamento e inicia uma nova busca', async () => {
    const primeiraBusca = defer<string>();
    const segundaBusca = defer<string>();
    const buscar = vi
      .fn<() => Promise<string>>()
      .mockImplementationOnce(() => primeiraBusca.promise)
      .mockImplementationOnce(() => segundaBusca.promise);
    const { carregar, recarregar } = criarCarregadorCoalescido(buscar);

    const emAndamento = carregar();
    const recarregando = recarregar();

    expect(buscar).toHaveBeenCalledTimes(1);
    expect(await jaResolveu(recarregando)).toBe(false);

    primeiraBusca.resolver('perfil antigo');
    await emAndamento;

    expect(buscar).toHaveBeenCalledTimes(2);
    expect(await jaResolveu(recarregando)).toBe(false);

    segundaBusca.resolver('perfil novo');
    await recarregando;

    expect(await jaResolveu(recarregando)).toBe(true);
  });

  it('coalesce recarregars concorrentes em uma única busca nova após drenar', async () => {
    const primeiraBusca = defer<string>();
    const novaBusca = defer<string>();
    const buscar = vi
      .fn<() => Promise<string>>()
      .mockImplementationOnce(() => primeiraBusca.promise)
      .mockImplementationOnce(() => novaBusca.promise);
    const { carregar, recarregar } = criarCarregadorCoalescido(buscar);

    const emAndamento = carregar();
    const primeiroRecarregar = recarregar();
    const segundoRecarregar = recarregar();

    expect(segundoRecarregar).toBe(primeiroRecarregar);
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(await jaResolveu(primeiroRecarregar)).toBe(false);
    expect(await jaResolveu(segundoRecarregar)).toBe(false);

    primeiraBusca.resolver('perfil antigo');
    await emAndamento;
    await Promise.resolve();

    expect(buscar).toHaveBeenCalledTimes(2);
    expect(await jaResolveu(primeiroRecarregar)).toBe(false);
    expect(await jaResolveu(segundoRecarregar)).toBe(false);

    novaBusca.resolver('perfil novo');
    await Promise.all([primeiroRecarregar, segundoRecarregar]);

    expect(await jaResolveu(primeiroRecarregar)).toBe(true);
    expect(await jaResolveu(segundoRecarregar)).toBe(true);
    expect(buscar).toHaveBeenCalledTimes(2);
  });
});
