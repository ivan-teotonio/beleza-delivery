import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { meuPerfil, registrarDispositivo, sair, sairDeTodosOsDispositivos } from '../lib/api';
import { criarCarregadorCoalescido } from '../lib/carregador';
import { mensagemErro } from '../lib/errors';
import { prepararNotificacoes } from '../lib/notifications';
import { cacheClear, cacheGet, cacheSet } from '../lib/offline/db';
import { supabase } from '../lib/supabase';
import type { PerfilUsuario, TipoConta } from '../lib/types';

interface SessionContextValue {
  session: Session | null;
  perfil: PerfilUsuario | null;
  tipo: TipoConta | null;
  loading: boolean;
  perfilLoading: boolean;
  perfilStale: boolean;
  erroPerfil: string | null;
  precisaOnboarding: boolean;
  cadastroIncompleto: boolean;
  recarregarPerfil: () => Promise<void>;
  encerrarSessao: () => Promise<void>;
  encerrarTodasAsSessoes: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

async function lerCachePerfil(): Promise<PerfilUsuario | null> {
  const cache = await cacheGet<PerfilUsuario>('perfil');
  return cache?.value ?? null;
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [loading, setLoading] = useState(true);
  const [perfilLoading, setPerfilLoading] = useState(false);
  const [perfilStale, setPerfilStale] = useState(false);
  const [erroPerfil, setErroPerfil] = useState<string | null>(null);
  const userIdRef = useRef<string | null>(null);
  const geracaoRef = useRef(0);

  const buscarPerfil = useCallback(async () => {
    const geracao = geracaoRef.current;
    const atual = () => geracaoRef.current === geracao;
    setPerfilLoading(true);
    try {
      const dados = await meuPerfil();
      if (!atual()) return;
      setPerfil(dados);
      setPerfilStale(false);
      setErroPerfil(null);
      await cacheSet('perfil', dados);
    } catch (erro) {
      if (!atual()) return;
      const cache = await lerCachePerfil();
      if (!atual()) return;
      if (cache) {
        setPerfil(cache);
        setPerfilStale(true);
        setErroPerfil(null);
      } else {
        setErroPerfil(mensagemErro(erro));
      }
    } finally {
      if (atual()) setPerfilLoading(false);
    }
  }, []);

  const carregador = useMemo(() => criarCarregadorCoalescido(buscarPerfil), [buscarPerfil]);
  const carregarPerfil = carregador.carregar;
  const recarregarPerfil = carregador.recarregar;

  const invalidarPerfil = useCallback(() => {
    geracaoRef.current += 1;
    carregador.reiniciar();
  }, [carregador]);

  const limparEstadoPerfil = useCallback(() => {
    userIdRef.current = null;
    setPerfil(null);
    setPerfilStale(false);
    setErroPerfil(null);
    setPerfilLoading(false);
  }, []);

  useEffect(() => {
    let ativo = true;

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!ativo) return;
        setSession(data.session);
        if (data.session) {
          userIdRef.current = data.session.user.id;
          await carregarPerfil();
        }
      } catch {
        if (ativo) setErroPerfil('Não foi possível restaurar sua sessão.');
      } finally {
        if (ativo) setLoading(false);
      }
    })();

    const { data: assinatura } = supabase.auth.onAuthStateChange((evento, novaSessao) => {
      if (!ativo) return;
      setSession(novaSessao);

      if (evento === 'SIGNED_OUT' || !novaSessao) {
        invalidarPerfil();
        limparEstadoPerfil();
        return;
      }

      if (userIdRef.current !== novaSessao.user.id) {
        userIdRef.current = novaSessao.user.id;
        void carregarPerfil();
        return;
      }

      if (evento === 'USER_UPDATED' || evento === 'TOKEN_REFRESHED') {
        void carregarPerfil();
      }
    });

    return () => {
      ativo = false;
      assinatura.subscription.unsubscribe();
    };
  }, [carregarPerfil, invalidarPerfil, limparEstadoPerfil]);

  useEffect(() => {
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });
    return () => assinatura.remove();
  }, []);

  const usuarioId = perfil?.usuario?.id ?? session?.user.id ?? null;

  useEffect(() => {
    if (!usuarioId) return;
    let cancelado = false;
    prepararNotificacoes()
      .then((token) => {
        if (!token || cancelado) return;
        registrarDispositivo(usuarioId, token, Platform.OS).catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [usuarioId]);

  const encerrarSessao = useCallback(async () => {
    invalidarPerfil();
    try {
      await sair();
    } catch {
      // Mesmo com falha de rede, encerramos a sessão local.
    } finally {
      await cacheClear();
      limparEstadoPerfil();
      setSession(null);
    }
  }, [invalidarPerfil, limparEstadoPerfil]);

  const encerrarTodasAsSessoes = useCallback(async () => {
    invalidarPerfil();
    await sairDeTodosOsDispositivos();
    await cacheClear();
    limparEstadoPerfil();
    setSession(null);
  }, [invalidarPerfil, limparEstadoPerfil]);

  const tipo = (perfil?.usuario?.tipo ?? null) as TipoConta | null;
  const precisaOnboarding = tipo === 'profissional' && !perfil?.profissional;
  const cadastroIncompleto = tipo === 'incompleto';

  const valor = useMemo<SessionContextValue>(
    () => ({
      session,
      perfil,
      tipo,
      loading,
      perfilLoading,
      perfilStale,
      erroPerfil,
      precisaOnboarding,
      cadastroIncompleto,
      recarregarPerfil,
      encerrarSessao,
      encerrarTodasAsSessoes,
    }),
    [
      session,
      perfil,
      tipo,
      loading,
      perfilLoading,
      perfilStale,
      erroPerfil,
      precisaOnboarding,
      cadastroIncompleto,
      recarregarPerfil,
      encerrarSessao,
      encerrarTodasAsSessoes,
    ],
  );

  return <SessionContext.Provider value={valor}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession deve ser usado dentro de SessionProvider');
  return ctx;
}
