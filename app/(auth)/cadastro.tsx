import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../src/components/Screen';
import { AppText } from '../../src/components/AppText';
import { TextField } from '../../src/components/TextField';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { FormError } from '../../src/components/ErrorState';
import { atualizarDadosCliente } from '../../src/lib/api';
import { mensagemErro } from '../../src/lib/errors';
import { formatPhone, onlyDigits } from '../../src/lib/format';
import { useSession } from '../../src/providers/SessionProvider';
import { useToast } from '../../src/providers/ToastProvider';
import { colors, spacing } from '../../src/theme';

export default function Cadastro() {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const { tipo, recarregarPerfil } = useSession();
  const { showToast } = useToast();

  if (tipo !== 'cliente') return <Redirect href="/inicio" />;

  async function enviar() {
    setErro(null);

    if (nome.trim().length < 2) {
      setErro('Informe seu nome completo.');
      return;
    }
    if (onlyDigits(telefone).length < 10) {
      setErro('Informe um telefone com DDD.');
      return;
    }
    if (!aceite) {
      setErro('É necessário aceitar o tratamento de dados para continuar.');
      return;
    }

    setCarregando(true);
    try {
      await atualizarDadosCliente(nome.trim(), onlyDigits(telefone));
      await recarregarPerfil();
      showToast('Perfil concluído!');
      router.replace('/inicio');
    } catch (falha) {
      setErro(mensagemErro(falha));
    } finally {
      setCarregando(false);
    }
  }

  return (
    <Screen keyboard contentContainerStyle={styles.conteudo}>
      <Pressable
        onPress={() => router.replace('/escolher-tipo')}
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        style={styles.voltar}
      >
        <Ionicons name="arrow-back" size={24} color={colors.primary} />
      </Pressable>

      <AppText variant="display">Completar perfil</AppText>
      <AppText variant="body" color={colors.textMuted} style={styles.subtitulo}>
        Falta pouco: informe seu nome e telefone. Você poderá cadastrar seu endereço depois.
      </AppText>

      <Card>
        <FormError mensagem={erro} />

        <TextField
          label="Nome completo"
          required
          value={nome}
          onChangeText={setNome}
          placeholder="Seu nome"
          autoCapitalize="words"
          autoComplete="name"
          leftIcon="person-outline"
          editable={!carregando}
        />
        <TextField
          label="Telefone com DDD"
          required
          value={telefone}
          onChangeText={(texto) => setTelefone(formatPhone(texto))}
          placeholder="(11) 99999-9999"
          keyboardType="phone-pad"
          autoComplete="tel"
          leftIcon="call-outline"
          returnKeyType="done"
          onSubmitEditing={() => void enviar()}
          editable={!carregando}
        />

        <Pressable
          onPress={() => setAceite((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityLabel="Aceito o tratamento dos meus dados pessoais conforme a LGPD"
          accessibilityState={{ checked: aceite }}
          style={styles.aceite}
        >
          <Ionicons
            name={aceite ? 'checkbox' : 'square-outline'}
            size={26}
            color={aceite ? colors.primary : colors.borderStrong}
          />
          <AppText variant="caption" style={styles.aceiteTexto}>
            Autorizo o uso dos meus dados para cadastro, busca, agendamento e comunicação, conforme a LGPD.
            Posso exportar ou excluir meus dados no meu perfil.
          </AppText>
        </Pressable>

        <Button
          label="Concluir perfil"
          onPress={() => void enviar()}
          loading={carregando}
          disabled={carregando}
          icon="checkmark-circle-outline"
          size="lg"
          style={styles.botao}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  conteudo: { paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  voltar: { width: 48, height: 48, justifyContent: 'center', marginBottom: spacing.sm },
  subtitulo: { marginTop: spacing.sm, marginBottom: spacing.lg },
  aceite: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minHeight: 48,
    marginBottom: spacing.lg,
  },
  aceiteTexto: { flex: 1 },
  botao: { marginTop: spacing.sm },
});
