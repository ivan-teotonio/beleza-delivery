export interface CarregadorCoalescido<T> {
  carregar: () => Promise<void>;
  recarregar: () => Promise<void>;
}

export function criarCarregadorCoalescido<T>(buscar: () => Promise<T>): CarregadorCoalescido<T> {
  let emAndamento: Promise<void> | null = null;

  function iniciar(): Promise<void> {
    let promessa!: Promise<void>;
    promessa = Promise.resolve(buscar())
      .then(() => undefined)
      .finally(() => {
        if (emAndamento === promessa) emAndamento = null;
      });
    emAndamento = promessa;
    return promessa;
  }

  return {
    carregar: () => emAndamento ?? iniciar(),
    recarregar: async () => {
      if (emAndamento) {
        try {
          await emAndamento;
        } catch {
          // Drena a busca anterior mesmo que ela tenha falhado.
        }
      }
      await iniciar();
    },
  };
}
