import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../src/components/Screen';
import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { FormError } from '../../src/components/ErrorState';
import { Button } from '../../src/components/Button';
import { Notice } from '../../src/components/Notice';
import { Alert } from 'react-native';
import { definirTipoConta } from '../../src/lib/api';
import { mensagemErro } from '../../src/lib/errors';
import { useSession } from '../../src/providers/SessionProvider';
import { useToast } from '../../src/providers/ToastProvider';
import { colors, radius, spacing } from '../../src/theme';

const TIPOS = [
  {
    tipo: 'cliente',
    titulo: 'Sou cliente',
    descricao: 'Quero encontrar profissionais de beleza que atendem em casa, com preço de deslocamento transparente.',
    icone: 'person-outline' as const,
  },
  {
    tipo: 'profissional',
    titulo: 'Sou profissional',
    descricao: 'Quero oferecer meus serviços a domicílio, definir minha agenda, portfólio e faixas de deslocamento.',
    icone: 'cut-outline' as const,
  },
] as const;

type TipoEscolhido = (typeof TIPOS)[number]['tipo'];

export default function EscolherTipo() {
  const [carregandoTipo, setCarregandoTipo] = useState<TipoEscolhido | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const { perfil, tipo, recarregarPerfil } = useSession();
  const { showToast } = useToast();

  const tipoAtual = tipo ?? 'não definido';

  async function escolher(tipoEscolhido: TipoEscolhido) {
    if (carregandoTipo) return;

    const jaTemTipo = tipoAtual !== 'não definido';
    const mensagemConfirmacao = jaTemTipo
      ? `Você já é ${tipoAtual}. Deseja alterar para "${itemTitulo(tipoEscolhido)}"? Isso pode afetar seus dados existentes.`
      : `Você escolheu "${itemTitulo(tipoEscolhido)}". Deseja continuar?`;

    const confirmado = await new Promise<boolean>((resolve) => {
      Alert.alert(
        'Confirmar tipo de conta',
        mensagemConfirmacao,
        [
          { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Confirmar', style: 'destructive', onPress: () => resolve(true) },
        ],
      );
    });

    if (!confirmado) return;

    setErro(null);
    setCarregandoTipo(tipoEscolhido);
    try {
      await definirTipoConta(tipoEscolhido);
      await recarregarPerfil();
      router.replace(tipoEscolhido === 'cliente' ? '/inicio' : '/onboarding-profissional');
    } catch (falha) {
      const msg = mensagemErro(falha);
      setErro(msg);
      showToast(msg, 'error');
    } finally {
      setCarregandoTipo(null);
    }
  }

  function itemTitulo(tipo: TipoEscolhido): string {
    return tipo === 'cliente' ? 'Cliente' : 'Profissional';
  }

  return (
    <Screen contentContainerStyle={styles.conteudo}>
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        style={styles.voltar}
      >
        <Ionicons name="arrow-back" size={24} color={colors.primary} />
      </Pressable>

      <AppText variant="display">Como você quer usar o app?</AppText>
      <AppText variant="body" color={colors.textMuted} style={styles.subtitulo}>
        Escolha o tipo de conta. Você poderá completar seu perfil depois.
      </AppText>

      {tipoAtual !== 'não definido' ? (
        <Notice
          tone="info"
          message={`Seu tipo atual: ${tipoAtual === 'cliente' ? 'Cliente' : 'Profissional'}. Escolha abaixo para alterar.`}
          style={styles.avisoTipoAtual}
        />
      ) : null}

      <FormError mensagem={erro} />

      <View style={styles.cards}>
        {TIPOS.map((item) => {
          const estáCarregando = carregandoTipo === item.tipo;
          return (
            <Card
              key={item.tipo}
              onPress={() => void escolher(item.tipo)}
              disabled={estáCarregando}
              accessibilityLabel={item.titulo}
              accessibilityHint={estáCarregando ? 'Aguarde enquanto salvamos sua escolha.' : item.descricao}
              style={styles.card}
            >
              <View style={styles.icone}>
                <Ionicons name={item.icone} size={28} color={colors.primary} />
              </View>
              <View style={styles.cardTexto}>
                <AppText variant="subtitle">{item.titulo}</AppText>
                <AppText variant="caption" style={styles.descricao}>
                  {item.descricao}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.textMuted} />
            </Card>
          );
        })}
      </View>

      <Notice
        tone="info"
        message="Profissionais passam por aprovação administrativa antes de aparecer na busca. Você receberá uma notificação quando tudo estiver pronto."
        style={styles.aviso}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  conteudo: { paddingTop: spacing.xl, justifyContent: 'center' },
  voltar: { width: 48, height: 48, justifyContent: 'center', marginBottom: spacing.md },
  subtitulo: { marginTop: spacing.sm },
  cards: { gap: spacing.md, marginTop: spacing.xl },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icone: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTexto: { flex: 1 },
  descricao: { marginTop: spacing.xs },
  aviso: { marginTop: spacing.xl },
  avisoTipoAtual: { marginTop: spacing.xs, marginBottom: spacing.md },
});
