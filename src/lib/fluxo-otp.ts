import { rotaInicial } from './routes';
import type { RotaInicial } from './routes';
import type { PerfilUsuario } from './types';

interface ParametrosConfirmacao {
  email: string;
  enviadoEmMs: number;
}

/** Tolerância máxima para relógios locais adiantados em relação ao servidor. */
const TOLERANCIA_FUTURO_MS = 5 * 60 * 1000;

/** Parâmetros de deep link da tela de confirmação; null exige novo envio. */
export function validarParametrosConfirmacao(
  email: unknown,
  enviadoEm: unknown,
): ParametrosConfirmacao | null {
  if (typeof email !== 'string' || !email.trim() || !email.includes('@')) return null;
  if (typeof enviadoEm !== 'string' || !enviadoEm.trim()) return null;
  const enviadoEmMs = Number(enviadoEm);
  if (!Number.isFinite(enviadoEmMs) || enviadoEmMs <= 0) return null;
  if (enviadoEmMs > Date.now() + TOLERANCIA_FUTURO_MS) return null;
  return { email, enviadoEmMs };
}

interface DependenciasVerificacao {
  verificarCodigo: (email: string, codigo: string) => Promise<unknown>;
  meuPerfil: () => Promise<PerfilUsuario>;
  recarregarPerfil: () => Promise<void>;
  navegar: (rota: RotaInicial | '/') => void;
}

export async function concluirVerificacao(
  email: string,
  codigo: string,
  deps: DependenciasVerificacao,
): Promise<void> {
  await deps.verificarCodigo(email, codigo);
  try {
    const perfil = await deps.meuPerfil();
    await deps.recarregarPerfil();
    const tipo = perfil.usuario?.tipo ?? null;
    // Se o usuário ainda não escolheu o tipo de conta, envia para a tela de escolha
    deps.navegar(tipo === null || tipo === 'incompleto' ? '/escolher-tipo' : rotaInicial(tipo, false));
  } catch {
    deps.navegar('/');
  }
}
