# Cadastro e login por e-mail (OTP) — Design

**Data:** 2026-11-24
**Status:** aguardando aprovação do responsável
**Escopo:** mudança de escopo da SPEC v1.4 → v2.0 (MAIOR)
**Documentos de origem:** `docs/CONSTITUTION.MD` v1.3, `docs/SPEC.md` v1.4, `docs/PLAN.md` v4.0, `docs/TASK.md` v3.0

## 1. Intenção e por quê

Substituir e-mail/senha por um **código de uso único (OTP) de 6 dígitos enviado por e-mail**, válido por **80 minutos (4800 s)**, tanto no cadastro quanto no login.

O primeiro passo do cadastro passa a ser **somente o e-mail**. O tipo de conta (cliente ou profissional) e os dados complementares são coletados em etapas posteriores, porque o profissional tem campos adicionais obrigatórios (CPF, foto, documento, localização de referência, serviços, distância máxima e faixas de deslocamento).

Motivo: reduzir o atrito do primeiro contato e eliminar senhas fracas/esquecimento, sem enfraquecer as regras de autorização do Supabase. A decisão de quem é cliente, profissional ou administrador continua sendo do banco (RLS + RPC), nunca da tela.

## 2. Goals

- **G1** — Primeira tela de cadastro pede apenas e-mail; nenhuma senha, nenhum tipo, nenhum nome.
- **G2** — Envio e validação do código feitos pelo **Supabase Auth**; validade de 4800 s configurada no servidor; código de uso único; reenvio limitado a 1 a cada 60 s.
- **G3** — Depois do código: escolher tipo → completar perfil. Cliente completa nome e telefone; o endereço único (RF22) pode ser cadastrado depois, mas é obrigatório antes da primeira solicitação (RF23). Profissional completa todos os campos exigidos por RF03/RF26/RF27/RN11/RN12 e permanece `pendente` até aprovação administrativa (RF21).
- **G4** — Nenhuma credencial de senha no app; nenhuma regra de negócio nova em tela; Supabase continua sendo a autoridade (P8/C13–C17).
- **G5** — Documentação atualizada na ordem exigida pela Constituição §1: RFC curta → SPEC v2.0 → PLAN → TASK → código → verificação.

## 3. Non-goals

- Magic link, SMS, login Google, passkeys ou qualquer outro provedor.
- Alterar regras de deslocamento, agendamento, aceite/recusa, expiração ou pagamento.
- Reestruturar o repositório para o monorepo descrito no PLAN §3.
- Criar fluxo de "esqueci minha senha" — a senha deixa de existir no app.

## 4. Anti-goals (o que tornaria a mudança um fracasso)

- Usuário que validou o e-mail ficar preso sem rota para escolher o tipo ou sem conseguir retomar o cadastro.
- Profissional ser publicado na busca sem faixas válidas ou antes da aprovação.
- Código aceito depois dos 80 min, reenviado em loop, ou exposto em log/notificação/cache.
- Perfil `incompleto` receber dados de outro usuário por causa de RLS mal ajustada.
- Contas de demonstração/seed deixarem de funcionar sem aviso.

## 5. Constraints

- **Constituição:** C01 (Android/Expo), C02 (TalkBack, alto contraste, alvos ≥ 48 dp), C04 (Auth), C07 (endereço único), C11 (faixas/deslocamento), C13–C19 (Supabase como fonte de verdade, SQLite só cache, RLS, segredos fora do app), P8/P10/P11/P13.
- **Supabase Auth (documentação oficial consultada em 2026-11-24):** `signInWithOtp({ email })` envia o código; `verifyOtp({ email, token, type: 'email' })` devolve a sessão JWT. Para enviar **código** em vez de link, o template *Magic Link* precisa conter `{{ .Token }}`. A expiração é global (**Authentication → Sign In / Providers → Email → Email OTP expiration**) e também vale para links de confirmação, recuperação e convite. Limite padrão: um pedido a cada 60 s.
- **Código atual:**
  - `src/lib/api.ts:45-68` usa `signUp` com senha e `signInWithPassword`; `recuperarSenha`/`trocarCodigoPorSessao` nas linhas 75+.
  - `supabase/migrations/20261108000100_base_perfis.sql:100-131` — `handle_new_user` lê `tipo` do metadata e assume `cliente` quando ausente.
  - `public.usuario.tipo` é `NOT NULL` com `CHECK (tipo IN ('cliente','profissional','admin'))`.
  - `src/providers/SessionProvider.tsx:93-114,168-169` já reage a `onAuthStateChange` e calcula `precisaOnboarding`.
  - `src/lib/routes.ts:14-18` só conhece `cliente`, `profissional` e `admin`.
  - `app/(app)/_layout.tsx:21-31` redireciona para `/entrar` sem sessão e para onboarding quando profissional sem perfil.
  - `app/(auth)/entrar.tsx` tem campo de senha, link "Esqueci minha senha" e contas demo com e-mail.
- **Divergência conhecida:** o `PLAN.md` §3 descreve monorepo (`apps/mobile`, `packages/shared`), mas o repositório é plano (`app/`, `src/`, `package.json` único). Esta mudança **não** reorganiza pastas; implementa no layout atual.

## 6. Abordagens consideradas

| Abordagem | Como funciona | Trade-off | Veredito |
|---|---|---|---|
| **A. Em etapas, tipo depois do código** | E-mail → código → tipo → perfil do cliente ou do profissional | Único caminho que mantém o primeiro passo com só o e-mail. Custa uma migration no trigger e um estado `incompleto`. | **Escolhida** |
| B. Tipo antes do e-mail | Botões "Sou cliente"/"Sou profissional" na primeira tela; tipo já vai no pedido do código | Trigger mais simples, mas quebra a restrição "só e-mail" epolui a primeira tela para baixa visão/mobilidade reduzida | Rejeitada |
| C. Formulário único condicional | Após o código, uma tela com abas que abre os campos do profissional | Menos telas, porém formulário longo, validação das faixas no meio dele e má navegação com TalkBack | Rejeitada |

## 7. Como será feito (decisões já tomadas)

### 7.1 Fluxo de telas

```text
/entrar  (somente e-mail)
   → /confirmar-codigo  (6 dígitos, 80 min, "Reenviar código" após 60 s)
       → /escolher-tipo
           ├─ cliente → /cadastro?etapa=perfil  (nome, telefone, aceite LGPD, endereço depois)
           └─ profissional → /onboarding-profissional → /atendimento-domicilio
                              → status pendente → aprovação admin
```

- `/entrar` serve **também** para login: mesmo campo de e-mail, mesmo envio de código. Perde o campo de senha e o link "Esqueci minha senha".
- Nova rota `app/(auth)/confirmar-codigo.tsx`: campo com 6 posições, `autoComplete="one-time-code"`, rótulo e dicas para TalkBack, contagem regressiva em texto, botão de reenvio desabilitado por 60 s, mensagens em português para código errado, código expirado e limite de envio.
- `/escolher-tipo` deixa de ser a porta de entrada e passa a ser a etapa **após** o código. Cada opção chama a RPC `definir_tipo_conta` e navega conforme o tipo.
- `app/(auth)/cadastro.tsx` é reescrito como "completar perfil": sem senha e sem confirmação de senha; o tipo vem da sessão. O aceite LGPD continua aqui.
- `app/(auth)/recuperar-senha.tsx` e `app/redefinir-senha.tsx` saem do fluxo e são removidos (links e rotas), para não deixar caminho morto.

### 7.2 Backend e configuração

- **Migration `supabase/migrations/20261108001000_auth_otp_perfil_incompleto.sql`:**
  - Amplia o `CHECK` de `usuario.tipo` para incluir `'incompleto'` (sem mudar o `DEFAULT 'cliente'` das inserções legadas/seed).
  - Reescreve `handle_new_user`: `v_tipo := coalesce(nullif(new.raw_user_meta_data->>'tipo',''), 'incompleto')`; valores aceitos vindos de metadata: **apenas** `cliente` e `profissional`; qualquer outro valor (inclusive `admin`) vira `incompleto`. Cria linha em `cliente` somente quando `v_tipo = 'cliente'`. O seed continua criando o admin e o promovendo com `update public.usuario set tipo = 'admin'` (como já faz `supabase/seed.sql:92-94`), sem depender de metadata enviado pelo cliente.
  - Cria `definir_tipo_conta(p_tipo text)` `SECURITY DEFINER`: só atua quando o `usuario` do JWT está como `incompleto`, aceita apenas `cliente`/`profissional`, grava o tipo, cria o registro de `cliente` quando aplicável, registra log de auditoria (`tipo_definido`) e é idempotente (segunda chamada com o mesmo tipo não duplica nada). `REVOKE` de `public`, `GRANT EXECUTE` a `authenticated`.
  - Nenhuma tabela nova; RLS continua habilitada em todas. Política de `usuario` continua negando ao próprio usuário a troca direta de `tipo`.
- **Configuração do Supabase (fora do código, mas parte da entrega):** manter cadastro de novos usuários habilitado, **desativar "Confirm email"** e **desativar senha no Auth** — a própria validação do OTP já confirma o e-mail, e assim o primeiro código de um usuário novo usa o template *Magic Link* com `{{ .Token }}` e é verificado com `type: 'email'`. Por redundância, o template *Confirm signup* também recebe `{{ .Token }}`. `Email OTP expiration = 4800` segundos; documentar que esse valor afeta também os outros links de e-mail; URL de redirecionamento não é necessária para o fluxo de código. A configuração local será versionada em `supabase/config.toml` (hoje ausente) para não depender só do painel.
- **`src/lib/api.ts`:** substitui `cadastrar`/`entrar` por `enviarCodigo(email)` e `verificarCodigo(email, token)`; adiciona `definirTipoConta(tipo)`; remove funções de senha. Erros do Supabase (`otp_expired`, `invalid_otp`, 429) passam pelo mapeador `mensagemErro` com texto em português.
- **`src/lib/types.ts`:** `TipoConta` passa a incluir `'incompleto'`.
- **`src/lib/routes.ts`:** `RotaInicial` inclui `'/escolher-tipo'`; `rotaInicial('incompleto')` retorna essa rota.
- **`SessionProvider`:** expõe `cadastroIncompleto = tipo === 'incompleto'`; `precisaOnboarding` continua como está. `app/(app)/_layout.tsx` redireciona contas incompletas para `/escolher-tipo` antes de liberar as tabs.
- **Demo/seed:** as mesmas contas de demonstração continuam (mesmos e-mails); o modo demo apenas pré-preenche o e-mail. Em Supabase local, o código aparece no Inbucket; em projeto remoto é necessário SMTP configurado. Nenhuma senha é pré-preenchida.

### 7.3 Segurança, auditoria e acessibilidade

- O código nunca é gravado em log, toast, notificação, SQLite ou relatório de erro; só o e-mail em formato normal aparece na tela.
- Reenvio respeita o limite do Supabase (60 s) no cliente e no servidor; o cliente não tenta "corrigir" um 429 com retry automático.
- `definir_tipo_conta` valida permissão no banco, não na tela; log de auditoria registra a mudança de tipo.
- Perfil `incompleto` não ganha acesso ampliado: as políticas atuais continuam valendo e a rota é forçada antes de qualquer tab.
- Telas novas/alteradas com rótulos TalkBack, alvos ≥ 48 dp, contraste AA e erro anunciado ao leitor de tela.

### 7.4 Documentação (ordem obrigatória)

1. RFC curta em `docs/rfc/2026-11-24-otp-email.md` com o problema, a decisão e o impacto em C04.
2. `SPEC.md` v2.0: RF02/RF03 reescritos, RNF01 reescrito, novos CUs 1.2/1.4, novo CU para definir tipo, critério de aceite para OTP expirado e para perfil incompleto, registro de mudanças.
3. `CONSTITUTION.MD` v1.4: C04 passa a descrever **Auth via OTP de e-mail, sem senha no app**. Exige aprovação explícita do responsável (Constituição, "Natureza").
4. `PLAN.md` v4.1: contrato de API (tabelas/RPCs/limites), marco M1 ajustado, estratégia de testes com OTP/RLS.
5. `TASK.md`: novas tasks em M1 com status ⬜, vinculadas aos RFs alterados.

### 7.5 Verificação

- Regras de negócio/testes: código válido (80 min), código expirado, código errado, reenvio dentro de 60 s, mesmo código usado duas vezes (segunda falha), pedido para e-mail inexistente vs existente (mensagem não distingue, conforme Supabase).
- Integração: fluxo cliente completo, fluxo profissional completo (faixas RN11/RN12 e pendente), admin continua aprovando, seed preservado.
- Banco/RLS: conta `incompleto` não lê dados de terceiros; `definir_tipo_conta` não aceita `admin`; segunda chamada não duplica `cliente`; política de `usuario.tipo` continua bloqueando update direto.
- Regressão: precificação (SPEC §6.3), agendamento/concorrência e auditoria continuam verdes.
- UI/a11y: TalkBack, contraste, alvos ≥ 48 dp nas telas novas e alteradas.
- CI: `tsc --noEmit`, `vitest`, `expo-doctor`, `expo export --platform android`.

## 8. Decisões do responsável e pré-requisito de ambiente

Decidido pelo responsável em 2026-11-24:

- **Senha desativada no Auth** — contas antigas passam a entrar somente com código; não há mecanismo legado de senha.
- **C04 aprovada** — a Constituição passa a descrever autenticação por OTP de e-mail, sem senha no app; a justificativa fica registrada na SPEC v2.0.

Pré-requisito ainda sem confirmação de acesso:

- **Configuração do projeto Supabase hospedado e SMTP.** O responsável não soube informar se tem acesso ao painel/API para aplicar template com `{{ .Token }}`, expiração de 4800 s, cadastro habilitado, "Confirm email" desligado e senha desligada, nem se existe remetente SMTP funcional. Isto **não bloqueia o planejamento nem a implementação local**: o trabalho segue com `supabase/config.toml` versionado e validação via Inbucket. Fica registrado como **bloqueio para validação ponta a ponta e deploy em produção**. O plano deve listar explicitamente: (1) acesso de administrador ao projeto Supabase, (2) provedor SMTP configurado e domínio de e-mail de teste que realmente receba mensagens, (3) execução do checklist de configuração antes do deploy.

## 9. Deixado para o builder

- Nomes exatos das tasks, arquivos de teste e ordem de edição das telas.
- Detalhe de implementação do campo de 6 dígitos (componente próprio ou `TextField` adaptado), desde que a acessibilidade seja atendida.
- Estratégia de exibição da contagem regressiva (timestamp local derivado da resposta do envio; o servidor continua sendo a autoridade da validade).
- Como o modo demo mostra ao tester onde encontrar o código em cada ambiente (Inbucket local ou caixa SMTP do projeto remoto).
