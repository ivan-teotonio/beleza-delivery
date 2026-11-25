import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../src/components/Screen';
import { AppText } from '../../src/components/AppText';
import { TextField } from '../../src/components/TextField';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { FormError } from '../../src/components/ErrorState';
import { Notice } from '../../src/components/Notice';
import { enviarCodigo, meuPerfil, verificarCodigo } from '../../src/lib/api';
import { mensagemErro } from '../../src/lib/errors';
import { concluirVerificacao } from '../../src/lib/fluxo-otp';
import {
  codigoValido,
  formatarContador,
  normalizarCodigo,
  podeReenviar,
  segundosRestantes,
} from '../../src/lib/otp';
import { useSession } from '../../src/providers/SessionProvider';
import { colors, spacing } from '../../src/theme';

export default function ConfirmarCodigo() {
  const { email, enviadoEm } = useLocalSearchParams<{ email: string; enviadoEm: string }>();
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [ultimoEnvioEm, setUltimoEnvioEm] = useState(Number(enviadoEm));
  const [agora, setAgora] = useState(Date.now());
  const { recarregarPerfil } = useSession();

  useEffect(() => {
    const intervalo = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(intervalo);
  }, []);

  const contador = formatarContador(segundosRestantes(ultimoEnvioEm, agora));

  async function confirmar() {
    if (!codigoValido(codigo) || carregando) return;
    setErro(null);
    setCarregando(true);
    try {
      await concluirVerificacao(email, codigo, {
        verificarCodigo,
        meuPerfil,
        recarregarPerfil,
        navegar: (rota) => router.replace(rota),
      });
    } catch (falha) {
      setErro(mensagemErro(falha));
    } finally {
      setCarregando(false);
    }
  }

  async function reenviar() {
    setErro(null);
    setCarregando(true);
    try {
      const { enviadoEmMs } = await enviarCodigo(email);
      setUltimoEnvioEm(enviadoEmMs);
      setAgora(Date.now());
      setCodigo('');
    } catch (falha) {
      setErro(mensagemErro(falha));
    } finally {
      setCarregando(false);
    }
  }

  return (
    <Screen keyboard contentContainerStyle={styles.conteudo}>
      <View style={styles.hero}>
        <View style={styles.logo}>
          <Ionicons name="mail-outline" size={36} color={colors.textOnPrimary} />
        </View>
        <AppText variant="title" center>
          Confirme seu e-mail
        </AppText>
        <AppText variant="body" color={colors.textMuted} center>
          Digite o código de 6 dígitos que enviamos para {email}.
        </AppText>
      </View>

      <Card>
        <FormError mensagem={erro} />

        <TextField
          label="Código"
          required
          value={codigo}
          onChangeText={normalizarCodigo}
          placeholder="6 dígitos"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={6}
          accessibilityLabel="Código de 6 dígitos enviado ao seu e-mail"
          returnKeyType="go"
          onSubmitEditing={() => void confirmar()}
          editable={!carregando}
          style={styles.codigo}
        />

        <AppText
          variant="bodyStrong"
          color={colors.primaryDark}
          accessibilityLabel="Tempo restante do código"
          accessibilityValue={{ text: contador }}
          center
          style={styles.contador}
        >
          Tempo restante: {contador}
        </AppText>

        <Button
          label="Confirmar código"
          onPress={() => void confirmar()}
          loading={carregando}
          disabled={!codigoValido(codigo) || carregando}
          size="lg"
          style={styles.botao}
        />
        <Button
          label="Reenviar código"
          onPress={() => void reenviar()}
          variant="outline"
          disabled={!podeReenviar(ultimoEnvioEm, agora) || carregando}
          style={styles.botaoReenviar}
        />
      </Card>

      <Notice
        tone="info"
        title="Não recebeu o e-mail?"
        message="Confira também a pasta de spam. Você pode solicitar um novo código após o tempo de espera."
        style={styles.aviso}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  conteudo: { paddingTop: spacing.xl, paddingBottom: spacing.xxl },
  hero: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xl },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  codigo: { letterSpacing: 6, textAlign: 'center' },
  contador: { marginBottom: spacing.lg },
  botao: { minHeight: 48 },
  botaoReenviar: { minHeight: 48, marginTop: spacing.sm },
  aviso: { marginTop: spacing.lg, marginBottom: 0 },
});
