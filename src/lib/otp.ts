export const OTP_TAMANHO = 6;
export const OTP_VALIDADE_SEGUNDOS = 4800;
export const REENVIO_INTERVALO_SEGUNDOS = 60;

export function normalizarCodigo(valor: string): string {
  return valor.replace(/\D/g, '').substring(0, OTP_TAMANHO);
}

export function codigoValido(valor: string): boolean {
  return /^\d{6}$/.test(valor);
}

export function aoDigitarCodigo(definirCodigo: (valor: string) => void): (valor: string) => void {
  return (valor) => definirCodigo(normalizarCodigo(valor));
}

export function segundosRestantes(enviadoEmMs: number, agoraMs: number): number {
  const decorrido = agoraMs - enviadoEmMs;
  const resto = OTP_VALIDADE_SEGUNDOS * 1000 - decorrido;
  return Math.min(OTP_VALIDADE_SEGUNDOS, Math.max(0, Math.ceil(resto / 1000)));
}

export function podeReenviar(enviadoEmMs: number, agoraMs: number): boolean {
  const decorrido = agoraMs - enviadoEmMs;
  return decorrido >= REENVIO_INTERVALO_SEGUNDOS * 1000;
}

export function formatarContador(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  const segs = segundos % 60;
  return `${minutos.toString().padStart(2, '0')}:${segs.toString().padStart(2, '0')}`;
}
