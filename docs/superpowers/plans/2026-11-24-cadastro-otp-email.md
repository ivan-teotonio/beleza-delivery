# Cadastro e login por e-mail (OTP) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir e-mail/senha por código OTP de 6 dígitos válido por 80 minutos no cadastro e no login, mantendo o cadastro em etapas (e-mail → código → tipo → perfil) para cliente e profissional.

**Architecture:** O Supabase Auth continua sendo a única autoridade de identidade: `signInWithOtp` envia o código e `verifyOtp` devolve a sessão JWT. O perfil é criado como `incompleto` pelo trigger e uma RPC transacional (`definir_tipo_conta`) grava o tipo escolhido; a RLS continua sendo a fronteira de autorização. O app não decide validade, não guarda código e não conhece senha.

**Tech Stack:** React Native 0.88 + Expo ~58 (Android), Expo Router ~58, TypeScript ~6.0, `@supabase/supabase-js` ^2.119, Postgres/Supabase (RLS + RPC), Vitest ^5.1, pgTAP, Supabase CLI.

**Spec:** `docs/superpowers/specs/2026-11-24-cadastro-otp-email-design.md`

## Global Constraints

- Código de **6 dígitos**; validade de **4800 segundos (80 minutos)** configurada no servidor — o app apenas exibe o contador.
- Reenvio mínimo de **60 segundos** (`auth.email.max_frequency = "1m"`); sem retry automático em 429.
- **Sem senha em nenhum ponto**: proibido `signUp` com password, `signInWithPassword`, `resetPasswordForEmail`, `exchangeCodeForSession`, `updateUser({ password })` e telas de recuperação/redefinição.
- `Confirm email` **desligado**; cadastro de novos usuários **habilitado**; autenticação por senha **desligada no projeto hospedado** (checklist manual — não há chave CLI documentada para isso).
- Template *Magic Link* contém `{{ .Token }}` (código, não link); template *Confirm signup* também contém `{{ .Token }}` por redundância.
- Admin **nunca** vem de metadata enviada pelo cliente: o seed promove com `update public.usuario set tipo = 'admin'`.
- Cliente não precisa de endereço para concluir o perfil; endereço é obrigatório antes da primeira solicitação (RF22/RF23).
- Profissional permanece `pendente` e sem publicação na busca até aprovação + faixas válidas (RF21/RN11/RN12/T112).
- Ordem obrigatória (Constituição §1): RFC → SPEC v2.0 → PLAN v4.1 → TASK → código → verificação. Nenhuma task de código antes da Task 1.
- Nenhum código, notificação, toast, log ou cache SQLite pode conter o OTP.
- Mensagens de erro em português; alvos de toque ≥ 48 dp, contraste AA, rótulos TalkBack nas telas novas/alteradas.
- Repositório é **plano** (`app/`, `src/`, `supabase/`): não reorganizar para monorepo, apesar de `PLAN.md` §3 descrever monorepo.
- Supabase CLI **não está instalada nesta máquina** (`supabase` não reconhecido): todo comando `supabase ...` é pré-requisito explícito, não verificação executada aqui.

## Review Focus

- **Código vencido após 80 min:** o usuário deve ver "O código expirou. Solicite um novo código." e conseguir pedir outro — teste em Task 5 (`expirado`) e Task 4 (`segundosRestantes` com 4801 s).
- **Reenvio dentro dos 60 s:** o botão deve ficar desabilitado e nenhuma segunda chamada `signInWithOtp` deve sair do app — teste em Task 4 (`podeReenviar`) e Task 6 (`enviarCodigo` chamado uma única vez).
- **Código reutilizado:** a segunda verificação com o mesmo token não pode abrir sessão — teste em Task 6 (`verificarCodigo` propaga erro da segunda chamada).
- **Conta `incompleto` e escalada de tipo:** sem tipo definido, o usuário vai para `/escolher-tipo` e não acessa tabs; `definir_tipo_conta('admin')` e update direto em `usuario.tipo` falham no banco — testes em Task 3 e Task 4 (`rotaInicial('incompleto')`).
- **Profissional sem aprovação/faixas:** continua fora da busca — preservado por T112; verificação de regressão em Task 10.

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `docs/rfc/2026-11-24-otp-email.md` | Justificativa da mudança de escopo e impacto em C04 |
| `docs/SPEC.md`, `docs/CONSTITUTION.MD`, `docs/PLAN.md`, `docs/TASK.md` | Regras, contrato e tasks atualizados antes do código |
| `docs/runbook-supabase-auth.md` | Checklist manual do projeto hospedado (SMTP, templates, senha desligada) |
| `supabase/config.toml`, `supabase/templates/codigo-otp.html` | Config local: 6 dígitos, 4800 s, 1m, sem confirmação por e-mail |
| `supabase/migrations/20261108001000_auth_otp_perfil_incompleto.sql` | `usuario.tipo` com `incompleto`, trigger e RPC `definir_tipo_conta` |
| `supabase/tests/auth_otp_perfil.sql` | pgTAP: tipos aceitos, idempotência, admin por metadata, RLS |
| `src/lib/otp.ts`, `src/lib/otp.test.ts` | Normalização/validação do código e contadores (lógica pura) |
| `src/lib/routes.ts`, `src/lib/routes.test.ts` | Rota inicial de conta incompleta |
| `src/lib/types.ts` | `TipoConta` com `incompleto` |
| `src/lib/errors.ts`, `src/lib/errors.test.ts` | Tradução dos erros de OTP |
| `src/lib/api.ts`, `src/lib/api.test.ts` | `enviarCodigo`, `verificarCodigo`, `definirTipoConta` (sem senha) |
| `src/providers/SessionProvider.tsx` | Expõe `cadastroIncompleto` |
| `app/index.tsx`, `app/(app)/_layout.tsx` | Redirecionamento de conta incompleta |
| `app/(auth)/entrar.tsx`, `app/(auth)/confirmar-codigo.tsx` | E-mail → código |
| `app/(auth)/escolher-tipo.tsx`, `app/(auth)/cadastro.tsx` | Tipo → perfil do cliente |
| `app/_layout.tsx`, `app/(auth)/recuperar.tsx`, `app/redefinir-senha.tsx` | Remoção do fluxo de senha |

---

### Task 1: Documentação (RFC → SPEC v2.0 → Constituição v1.4 → PLAN v4.1 → TASK)

**Files:**
- Create: `docs/rfc/2026-11-24-otp-email.md`
- Modify: `docs/SPEC.md:4,66,80,81,120,251,259,494-502`
- Modify: `docs/CONSTITUTION.MD:4,49,98-105`
- Modify: `docs/PLAN.md:22,96,351,647,673,699`
- Modify: `docs/TASK.md:4,25-39`

**Interfaces:**
- Consumes: `docs/superpowers/specs/2026-11-24-cadastro-otp-email-design.md` (§7.4).
- Produces: RF02, RF03, RNF01, CU 1.2, CU 1.4, CU 1.5 (definir tipo), C04 v1.4, contrato de API no PLAN, tasks T114–T123 com status ⬜.

- [ ] **Step 1: Escrever a RFC curta**

Crie `docs/rfc/2026-11-24-otp-email.md` com exatamente: título, data, `Problema` (atrito e senha), `Decisão` (OTP de 6 dígitos/4800 s no cadastro e login; cadastro em etapas), `Impacto na Constituição` (C04), `Alternativas descartadas` (tipo antes do e-mail; formulário único; magic link).

- [ ] **Step 2: Atualizar a SPEC para v2.0**

No cabeçalho troque `Versão: 1.4` por `Versão: 2.0` e a data por `2026-11-24`. Reescreva: §2.4 linha da autenticação (OTP de e-mail, sem senha); **RF02** (e-mail → código → tipo → nome/telefone; endereço depois, obrigatório antes da primeira solicitação); **RF03** (mesmo início + campos atuais do profissional); **RNF01** (Supabase Auth OTP de 6 dígitos/4800 s, JWT e `expo-secure-store`, sem senha); **CU 1.2**, **CU 1.4** e novo **CU 1.5** (definir tipo). Acrescente critérios de aceite para código expirado, código reutilizado e conta `incompleto`. Adicione linha `2.0` em §13 com as seções afetadas e a aprovação de C04 pelo responsável em 2026-11-24.

- [ ] **Step 3: Atualizar a Constituição para v1.4**

Troque a C04 (linha 49) por: "**Autenticação via Supabase Auth** (RNF01): código OTP de 6 dígitos enviado por e-mail, válido por 4800 segundos (80 min), sem senha no app; JWT de acesso/refresh e sessão em `expo-secure-store`. Login Google fica fora do escopo até decisão explícita." Atualize o cabeçalho para v1.4 e acrescente a linha `1.4 | 2026-11-24` em §7 com aprovação do responsável e RFC `docs/rfc/2026-11-24-otp-email.md`.

- [ ] **Step 4: Atualizar o PLAN para v4.1**

Troque A7 (linha 22) para OTP de e-mail sem senha. Em §4 documente o contrato: `usuario.tipo` aceita `incompleto`; RPC `definir_tipo_conta(p_tipo text)` (`SECURITY DEFINER`, só `authenticated`, idempotente, nega `admin`); `auth.email.otp_expiry = 4800`, `otp_length = 6`, `max_frequency = "1m"`, `enable_confirmations = false`, senha desligada no hosted. Em §6 ajuste o marco M1 para incluir OTP e perfil em etapas. Em §7 registre testes Vitest (helpers/API) + pgTAP (migração/RLS). Atualize o cabeçalho para v4.1.

- [ ] **Step 5: Criar tasks pendentes na TASK.md**

Em M1, acrescente com status ⬜ e dependências: `T114 | RF02,RNF01 | RFC/SPEC/CONSTITUTION/PLAN atualizados | —`; `T115 | RNF01 | config.toml + template + runbook | T114`; `T116 | RF02 | migration + pgTAP do perfil incompleto | T115`; `T117 | RF02 | tipos, rotas e helper OTP | T114`; `T118 | RNF01 | mensagens de erro do OTP | T117`; `T119 | RF02,RNF01 | API de envio/verificação sem senha | T116,T118`; `T120 | RF02 | sessão e redirecionamento de conta incompleta | T116,T119`; `T121 | RF02,CU1.2,CU1.4 | telas e-mail → código | T119,T120`; `T122 | RF02,RF03,CU1.5 | escolha de tipo e perfil do cliente | T121`; `T123 | RNF01 | remoção das telas de senha + verificação final | T122`. Atualize o cabeçalho para v3.1.

- [ ] **Step 6: Verificar e commitar**

Run: `git diff --check && Select-String -Path docs/SPEC.md -Pattern 'Versão: 2.0' && Select-String -Path docs/CONSTITUTION.MD -Pattern 'código OTP de 6 dígitos' && Select-String -Path docs/TASK.md -Pattern 'T123'`
Expected: sem erros de diff; uma ocorrência em cada arquivo.

```bash
git add docs/rfc/2026-11-24-otp-email.md docs/SPEC.md docs/CONSTITUTION.MD docs/PLAN.md docs/TASK.md
git commit -m "docs: migra autenticação para OTP de e-mail (SPEC v2.0)"
```

### Task 2: Configuração local do Supabase e runbook do hosted

**Files:**
- Create: `supabase/templates/codigo-otp.html`
- Create: `supabase/config.toml`
- Create: `docs/runbook-supabase-auth.md`

**Interfaces:**
- Consumes: Task 1 (`PLAN.md` contrato de Auth).
- Produces: template com `{{ .Token }}`; chaves `auth.email.otp_expiry = 4800`, `auth.email.otp_length = 6`, `auth.email.max_frequency = "1m"`, `auth.email.enable_confirmations = false`, `auth.enable_signup = true`, `auth.email.enable_signup = true`; checklist manual para o projeto remoto.

- [ ] **Step 1: Escrever o template do código**

Crie `supabase/templates/codigo-otp.html` com HTML simples em português contendo literalmente `{{ .Token }}` e o texto "Válido por 80 minutos." — sem link, sem botão, sem `{{ .ConfirmationURL }}`.

- [ ] **Step 2: Escrever o config.toml**

Crie `supabase/config.toml` com `project_id = "beleza-delivery"` e as seções `[auth]`, `[auth.email]`, `[auth.email.template.magic_link]`, `[auth.email.template.confirmation]` contendo exatamente as chaves do bloco Interfaces. Em `content_path` use `"./supabase/templates/codigo-otp.html"` para ambos os templates; `subject` em português ("Seu código de acesso" e "Confirme seu e-mail"). Não configure `auth.email.smtp.*`: o stack local usa Inbucket.

- [ ] **Step 3: Escrever o runbook do projeto hospedado**

Crie `docs/runbook-supabase-auth.md` com, em ordem: (1) acesso de administrador ao projeto Supabase; (2) provedor SMTP configurado e e-mail de teste que recebe mensagens; (3) Authentication → Providers → Email: cadastro habilitado, `Confirm email` desligado, senha desligada; (4) Authentication → Email Templates: *Magic Link* e *Confirm signup* com `{{ .Token }}`; (5) Email OTP expiration = 4800 s (avisar que afeta também recovery/convite); (6) executar antes de qualquer deploy. Registre no fim o bloqueio atual: responsável não confirmou acesso ao hosted/SMTP; validação ponta a ponta só local por ora.

- [ ] **Step 4: Verificar e commitar**

Run: `git diff --check && Select-String -Path supabase/config.toml -Pattern 'otp_expiry = 4800|otp_length = 6|max_frequency = "1m"|enable_confirmations = false' && Select-String -Path supabase/templates/codigo-otp.html -Pattern '\{\{ \.Token \}\}'`
Expected: 4 chaves encontradas e o placeholder presente.

```bash
git add supabase/config.toml supabase/templates/codigo-otp.html docs/runbook-supabase-auth.md
git commit -m "feat: configura OTP de 6 digitos com 80 min no Supabase local"
```

### Task 3: Migration do perfil incompleto e RPC definir_tipo_conta

**Files:**
- Create: `supabase/tests/auth_otp_perfil.sql`
- Create: `supabase/migrations/20261108001000_auth_otp_perfil_incompleto.sql`

**Interfaces:**
- Consumes: Task 2 (config local) e `supabase/migrations/20261108000100_base_perfis.sql:100-131` (`handle_new_user`) e `:141-145` (`usuario_select`).
- Produces: `public.definir_tipo_conta(p_tipo text) returns void` (`SECURITY DEFINER`, `REVOKE ... FROM public`, `GRANT EXECUTE ... TO authenticated`); `public.usuario.tipo` com valores `cliente|profissional|admin|incompleto`; linha em `public.cliente` criada na escolha de `cliente`.

- [ ] **Step 1: Escrever os testes pgTAP (falhando)**

Crie `supabase/tests/auth_otp_perfil.sql` com `begin; select plan(7);` e testes, usando `tests.set_role()`/`tests.preregister_user()` do helper pgTAP do Supabase quando necessário: (1) `usuario_tipo_check` aceita `incompleto`; (2) `handle_new_user` sem metadata → `usuario.tipo = 'incompleto'` e nenhuma linha em `cliente`; (3) metadata `tipo = 'admin'` → `incompleto`; (4) `definir_tipo_conta('cliente')` → `tipo = 'cliente'` e 1 linha em `cliente`; (5) segunda chamada com `cliente` → continua 1 linha; (6) `definir_tipo_conta('admin')` lança exceção; (7) `update public.usuario set tipo='admin'` por `authenticated` é negado por RLS/permissão. Termine com `select * from finish(); rollback;`.

- [ ] **Step 2: Rodar os testes e confirmar a falha**

Run: `supabase db test`
Expected: FAIL — coluna/check/RPC ainda não existem. Se a CLI não estiver instalada, registre o pré-requisito e prossiga; a falha é esperada até a Task 10.

- [ ] **Step 3: Implementar a migration**

Em `supabase/migrations/20261108001000_auth_otp_perfil_incompleto.sql`:
  - `alter table public.usuario drop constraint if exists usuario_tipo_check;` e recriar com `check (tipo in ('cliente','profissional','admin','incompleto'))`. Manter `default 'cliente'` (seed legado).
  - `create or replace function public.handle_new_user()` com `v_tipo text := coalesce(nullif(new.raw_user_meta_data->>'tipo',''), 'incompleto');` e `if v_tipo not in ('cliente','profissional') then v_tipo := 'incompleto'; end if;`; inserir em `public.cliente` somente quando `v_tipo = 'cliente'`, com `nome = coalesce(nullif(metadata->>'nome',''), split_part(new.email,'@',1))`. Preservar `on conflict (id) do nothing` e o trigger `on_auth_user_created`.
  - `definir_tipo_conta(p_tipo text)`: validar `p_tipo in ('cliente','profissional')`; ler `usuario.tipo` de `auth.uid()`; se ausente ou `admin`, lançar exceção; se já for o mesmo tipo, retornar sem efeito (idempotência); se for outro tipo já definido, lançar exceção; atualizar `usuario.tipo` e `atualizado_em`; quando `cliente`, inserir em `public.cliente (usuario_id, nome, telefone)` com nome = `split_part(email,'@',1)` e `telefone = null`, `on conflict (usuario_id) do nothing`; gravar em `public.log_auditoria` com `acao = 'tipo_definido'`, `entidade = 'usuario'`, `entidade_id = auth.uid()`, `detalhe_json = jsonb_build_object('tipo', p_tipo)`.

- [ ] **Step 4: Rodar os testes e confirmar a aprovação**

Run: `supabase db test`
Expected: PASS com 7 testes. Pré-requisito: CLI instalada e `supabase start` ativo.

- [ ] **Step 5: Commitar**

```bash
git add supabase/tests/auth_otp_perfil.sql supabase/migrations/20261108001000_auth_otp_perfil_incompleto.sql
git commit -m "feat: perfil incompleto e RPC definir_tipo_conta"
```

### Task 4: Tipos, rotas e helper de OTP

**Files:**
- Modify: `src/lib/types.ts:1`
- Modify: `src/lib/routes.ts:3-18`
- Create: `src/lib/otp.ts`
- Test: `src/lib/otp.test.ts`, `src/lib/routes.test.ts`

**Interfaces:**
- Consumes: Task 3 (`usuario.tipo = 'incompleto'`).
- Produces: `TipoConta` com `'incompleto'`; `rotaInicial('incompleto', false) === '/escolher-tipo'`; de `src/lib/otp.ts`: `OTP_TAMANHO = 6`, `OTP_VALIDADE_SEGUNDOS = 4800`, `REENVIO_INTERVALO_SEGUNDOS = 60`, `normalizarCodigo(valor: string): string`, `codigoValido(valor: string): boolean`, `segundosRestantes(enviadoEmMs: number, agoraMs: number): number`, `podeReenviar(enviadoEmMs: number, agoraMs: number): boolean`, `formatarContador(segundos: number): string` (`MM:SS`, minutos não limitados a 59).

- [ ] **Step 1: Escrever os testes falhando**

Em `src/lib/otp.test.ts`: `normalizarCodigo('1a2-3 4\n5 6 7') === '123456'`; `codigoValido('123456') === true` e `codigoValido('12345') === false`; `segundosRestantes(t, t + 4800000) === 0` e `segundosRestantes(t, t + 1000) === 4799`; `podeReenviar(t, t + 59000) === false` e `podeReenviar(t, t + 60000) === true`; `formatarContador(4800) === '80:00'` e `formatarContador(45) === '00:45'`. Em `src/lib/routes.test.ts`: `rotaInicial('incompleto', false) === '/escolher-tipo'`, `rotaInicial('admin', false) === '/aprovacoes'`, `rotaInicial('cliente', false) === '/inicio'`.

- [ ] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm test -- src/lib/otp.test.ts src/lib/routes.test.ts`
Expected: FAIL — módulo `./otp` não existe e `rotaInicial('incompleto')` retorna `/inicio`.

- [ ] **Step 3: Implementar**

Em `src/lib/types.ts`, `export type TipoConta = 'cliente' | 'profissional' | 'admin' | 'incompleto';`. Em `src/lib/routes.ts`, inclua `'/escolher-tipo'` em `RotaInicial` e retorne essa rota para `tipo === 'incompleto'` antes dos demais ramos. Crie `src/lib/otp.ts` com as constantes e funções do bloco Interfaces (`segundosRestantes` limita o resultado a `0..4800`; `podeReenviar` compara `>= 60000`).

- [ ] **Step 4: Rodar os testes e confirmar a aprovação**

Run: `npm test -- src/lib/otp.test.ts src/lib/routes.test.ts && npm run typecheck`
Expected: PASS nos dois arquivos e `tsc --noEmit` sem erros.

- [ ] **Step 5: Commitar**

```bash
git add src/lib/types.ts src/lib/routes.ts src/lib/otp.ts src/lib/otp.test.ts src/lib/routes.test.ts
git commit -m "feat: tipo incompleto e helper de contagem do OTP"
```

### Task 5: Mensagens de erro do OTP

**Files:**
- Modify: `src/lib/errors.ts:48-76`
- Test: `src/lib/errors.test.ts`

**Interfaces:**
- Consumes: nada além de `mensagemErro` existente.
- Produces: `mensagemErro('OTP expired')` → `'O código expirou. Solicite um novo código.'`; `mensagemErro('Invalid OTP')` → `'Código incorreto. Confira os 6 dígitos e tente novamente.'`; `mensagemErro('email rate limit exceeded')` → `'Muitas tentativas em pouco tempo. Aguarde e tente novamente.'`.

- [ ] **Step 1: Escrever os testes falhando**

Em `src/lib/errors.test.ts`, um `describe('erros de OTP')` com os três casos exatos do bloco Interfaces, mais `mensagemErro('invalid login credentials') === 'Não foi possível entrar. Solicite um novo código.'`.

- [ ] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm test -- src/lib/errors.test.ts`
Expected: FAIL nas quatro asserções.

- [ ] **Step 3: Implementar**

Em `traduzir()`, adicione: `/otp.*expired|expired.*otp|token.*expired|otp_expired/i` → mensagem de expirado; `/invalid.*otp|otp.*invalid|invalid token/i` → mensagem de código incorreto; troque a regra de `invalid login credentials` pela mensagem de entrada. Mantenha a regra de rate limit existente antes das novas e remova `password should be at least`.

- [ ] **Step 4: Rodar os testes e confirmar a aprovação**

Run: `npm test -- src/lib/errors.test.ts`
Expected: PASS.

- [ ] **Step 5: Commitar**

```bash
git add src/lib/errors.ts src/lib/errors.test.ts
git commit -m "feat: traduz erros de OTP para portugues"
```

### Task 6: API de envio/verificação sem senha

**Files:**
- Modify: `src/lib/api.ts:37-93`
- Test: `src/lib/api.test.ts`

**Interfaces:**
- Consumes: Task 5 (`mensagemErro`), Task 4 (`OTP_TAMANHO`).
- Produces: `enviarCodigo(email: string): Promise<{ enviadoEmMs: number }>`; `verificarCodigo(email: string, token: string): Promise<Session>` (tipo `Session` de `@supabase/supabase-js`); `definirTipoConta(tipo: 'cliente' | 'profissional'): Promise<void>`; remoção de `CadastroInput`, `cadastrar`, `entrar`, `recuperarSenha`, `trocarCodigoPorSessao`, `definirNovaSenha`. `atualizarDadosCliente(nome, telefone)` e `meuPerfil()` permanecem inalterados.

- [ ] **Step 1: Escrever os testes falhando**

Em `src/lib/api.test.ts`, use `vi.mock('./supabase', ...)` expondo `supabase.auth.signInWithOtp`, `supabase.auth.verifyOtp`, `supabase.auth.signOut` e `supabase.rpc` como `vi.fn()`. Testes: (1) `enviarCodigo(' Ana@Exemplo.COM ')` chama `signInWithOtp` com `{ email: 'ana@exemplo.com', options: { shouldCreateUser: true } }` e nenhum `password`/`data`; (2) retorna `enviadoEmMs` numérico; (3) `verificarCodigo('ana@exemplo.com','123456')` chama `verifyOtp` com `{ email, token, type: 'email' }` e retorna a sessão mockada; (4) segundo `verifyOtp` com `{ error: { message: 'Invalid OTP' } }` rejeita com `AppError` e mensagem da Task 5; (5) `definirTipoConta('cliente')` chama `rpc('definir_tipo_conta', { p_tipo: 'cliente' })`.

- [ ] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm test -- src/lib/api.test.ts`
Expected: FAIL — funções não exportadas.

- [ ] **Step 3: Implementar**

Em `src/lib/api.ts`, substitua o bloco de autenticação por: `enviarCodigo` → `supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } })`, `falha(error)` se houver erro, retorno `{ enviadoEmMs: Date.now() }`; `verificarCodigo` → `supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: 'email' })`, `falha(error)` se houver erro, lança `AppError('Não foi possível entrar. Solicite um novo código.')` se `data.session` for nulo, retorna `data.session`; `definirTipoConta` → `rpc<void>('definir_tipo_conta', { p_tipo: tipo })`. Exclua as funções de senha e o tipo `CadastroInput`.

- [ ] **Step 4: Rodar os testes e confirmar a aprovação**

Run: `npm test -- src/lib/api.test.ts && npm run typecheck`
Expected: PASS e sem erros de tipo (ajuste os mocks se `Session` exigir campos).

- [ ] **Step 5: Verificar a ausência de senha e commitar**

Run: `Select-String -Path src/lib/api.ts -Pattern 'signUp|signInWithPassword|resetPasswordForEmail|exchangeCodeForSession|updateUser|password'`
Expected: nenhuma ocorrência.

```bash
git add src/lib/api.ts src/lib/api.test.ts
git commit -m "feat: API de OTP substitui senha no cadastro e login"
```

### Task 7: Sessão e redirecionamento de conta incompleta

**Files:**
- Modify: `src/providers/SessionProvider.tsx:19-30,168-195`
- Modify: `app/(app)/_layout.tsx:9-33`

**Interfaces:**
- Consumes: Task 4 (`TipoConta` com `incompleto`).
- Produces: `useSession().cadastroIncompleto: boolean`; conta `incompleto` nunca renderiza as tabs.

- [ ] **Step 1: Implementar o estado no SessionProvider**

Acrescente `cadastroIncompleto: boolean` à interface `SessionContextValue`, calcule `const cadastroIncompleto = tipo === 'incompleto';` ao lado de `precisaOnboarding`, e inclua a nova propriedade no `valor` do `useMemo` e no array de dependências. Não altere `carregarPerfil`, `onAuthStateChange` nem `precisaOnboarding`.

- [ ] **Step 2: Implementar o redirecionamento**

Em `app/(app)/_layout.tsx`, destructure `cadastroIncompleto` do `useSession()` e, após o bloco `if (!perfil && erroPerfil)` e antes do `if (precisaOnboarding)`, insira `if (cadastroIncompleto) return <Redirect href="/escolher-tipo" />;`. `app/index.tsx` não muda: `rotaInicial('incompleto')` já resolve para `/escolher-tipo`.

- [ ] **Step 3: Verificar e commitar**

Run: `npm run typecheck`
Expected: sem erros. Verificação manual (com Supabase local e um usuário `incompleto`): abrir `/inicio` → redireciona para `/escolher-tipo`.

```bash
git add src/providers/SessionProvider.tsx "app/(app)/_layout.tsx"
git commit -m "feat: bloqueia tabs para conta incompleta"
```

### Task 8: Telas de e-mail e código

**Files:**
- Create: `app/(auth)/confirmar-codigo.tsx`
- Modify: `app/(auth)/entrar.tsx:19-226`

**Interfaces:**
- Consumes: Task 6 (`enviarCodigo`, `verificarCodigo`), Task 4 (`otp.ts`, `rotaInicial`), Task 7 (`recarregarPerfil`), `meuPerfil()` existente.
- Produces: rota `/confirmar-codigo` com parâmetros `email: string` e `enviadoEm: string` (ms); navegação para `rotaInicial(...)` após verificação.

- [ ] **Step 1: Reescrever `/entrar`**

Em `app/(auth)/entrar.tsx`: remova `senha`, `senhaRef`, o campo "Senha", o link "Esqueci minha senha" e a validação de senha. `acessar()` passa a validar só o e-mail (`trim()` + `@`), chama `const { enviadoEmMs } = await enviarCodigo(email)` e navega com `router.push({ pathname: '/confirmar-codigo', params: { email: email.trim().toLowerCase(), enviadoEm: String(enviadoEmMs) } })`. Remova o botão "Criar conta" e ajuste o texto de ajuda para "Informe seu e-mail para entrar ou criar sua conta". Em modo demo, `preencher()` preenche somente o e-mail (mesmos endereços de hoje).

- [ ] **Step 2: Criar `/confirmar-codigo`**

Crie `app/(auth)/confirmar-codigo.tsx` com `useLocalSearchParams<{ email: string; enviadoEm: string }>()`. Estado: `codigo`, `erro`, `carregando`, `ultimoEnvioEm` (inicializado com `Number(enviadoEm)`) e `agora` atualizado por `setInterval(..., 1000)` limpo no unmount. Campo de código com `keyboardType="number-pad"`, `autoComplete="one-time-code"`, `textContentType="oneTimeCode"`, `maxLength={6}`, `accessibilityLabel="Código de 6 dígitos enviado ao seu e-mail"`, `onChangeText={normalizarCodigo}`. Exiba `formatarContador(segundosRestantes(ultimoEnvioEm, agora))` em `AppText` com `accessibilityLabel="Tempo restante do código"`. Botão "Confirmar código" desabilitado enquanto `!codigoValido(codigo) || carregando`; ao confirmar, chame `verificarCodigo(email, codigo)` → `meuPerfil()` → `recarregarPerfil()` → `router.replace(rotaInicial(perfil.usuario?.tipo ?? null, false))`, com `mensagemErro` em `FormError`. Botão "Reenviar código" desabilitado enquanto `!podeReenviar(ultimoEnvioEm, agora)`; ao reenviar, chame `enviarCodigo(email)` e atualize `ultimoEnvioEm`. Todos os `Pressable` com `minHeight: 48`.

- [ ] **Step 3: Verificar e commitar**

Run: `npm run typecheck && npm test`
Expected: sem erros de tipo e testes existentes verdes. Checklist manual: código errado, código expirado, reenvio aos 60 s, TalkBack anunciando erro e contador.

```bash
git add "app/(auth)/entrar.tsx" "app/(auth)/confirmar-codigo.tsx"
git commit -m "feat: tela de email e confirmacao por codigo"
```

### Task 9: Escolha de tipo e perfil do cliente

**Files:**
- Modify: `app/(auth)/escolher-tipo.tsx:27-81`
- Modify: `app/(auth)/cadastro.tsx:19-310`

**Interfaces:**
- Consumes: Task 6 (`definirTipoConta`), Task 7 (`recarregarPerfil`, `tipo`), `atualizarDadosCliente` existente, Task 4 (`onlyDigits` de `src/lib/format`).
- Produces: `/escolher-tipo` grava o tipo e navega; `/cadastro` completa nome/telefone do cliente e volta para `/inicio`.

- [ ] **Step 1: Reescrever `/escolher-tipo`**

Em `app/(auth)/escolher-tipo.tsx`, importe `definirTipoConta`, `mensagemErro` e `useSession`. Substitua `onPress` dos cards por `async () => { setCarregando(true); try { await definirTipoConta(item.tipo); await recarregarPerfil(); router.replace(item.tipo === 'cliente' ? '/cadastro?etapa=perfil' : '/onboarding-profissional'); } catch (falha) { setErro(mensagemErro(falha)); } finally { setCarregando(false); } }`. Exiba `FormError` e desabilite ambos os cards durante `carregando`. Remova o botão "Já tenho conta" (sem sessão não se chega mais aqui; com sessão ele seria um loop).

- [ ] **Step 2: Reescrever `/cadastro` como "Completar perfil"**

Em `app/(auth)/cadastro.tsx`, remova `useLocalSearchParams`, `tipo`, abas de tipo, e-mail, senha, confirmação de senha e a chamada a `cadastrar`. Mantenha apenas `nome`, `telefone` (via `formatPhone`/`onlyDigits`) e o aceite LGPD. Valide `nome.trim().length >= 2` e `onlyDigits(telefone).length >= 10`. Ao enviar, chame `await atualizarDadosCliente(nome.trim(), onlyDigits(telefone))`, `await recarregarPerfil()`, `showToast('Perfil concluído!')` e `router.replace('/inicio')`. Adicione a guarda `if (tipo !== 'cliente') return <Redirect href="/inicio" />;` depois de todos os hooks do componente (nunca antes deles). Botão voltar aponta para `/escolher-tipo`.

- [ ] **Step 3: Verificar e commitar**

Run: `npm run typecheck && npm test`
Expected: sem erros e testes verdes. Checklist manual: cliente (tipo → perfil → início) e profissional (tipo → onboarding → faixas → pendente).

```bash
git add "app/(auth)/escolher-tipo.tsx" "app/(auth)/cadastro.tsx"
git commit -m "feat: perfil em etapas apos escolha de tipo"
```

### Task 10: Remoção do fluxo de senha e verificação final

**Files:**
- Delete: `app/(auth)/recuperar.tsx`, `app/redefinir-senha.tsx`
- Modify: `app/_layout.tsx:35`
- Modify: `docs/TASK.md` (status das tasks T114–T123)

**Interfaces:**
- Consumes: Tasks 1–9.
- Produces: nenhuma rota ou chamada de senha no app; TASK.md com ✅ e data para as tasks concluídas.

- [ ] **Step 1: Remover as telas e a rota de senha**

Exclua os dois arquivos e remova `<Stack.Screen name="redefinir-senha" />` de `app/_layout.tsx:35`.

- [ ] **Step 2: Rodar a verificação completa**

Run: `npm run typecheck && npm test && npm run doctor && npm run export:android`
Expected: todos os comandos passam. Se `expo-doctor` exigir rede, registre o aviso; `expo export` precisa concluir sem erro.

Run: `Select-String -Path app,src -Pattern 'Esqueci minha senha|redefinir-senha|recuperarSenha|signInWithPassword' -Recurse`
Expected: nenhuma ocorrência.

- [ ] **Step 3: Validar o fluxo ponta a ponta no local e atualizar status**

Com `supabase start` (pré-requisito: CLI instalada), valide: envio → e-mail no Inbucket → código válido → cliente; código errado; código expirado (4800 s); reenvio em <60 s; reuso do mesmo código; pedido para e-mail existente e inexistente retornando a mesma mensagem; profissional pendente sem faixas fora da busca; admin aprovando; seed com os mesmos e-mails. Marque T114–T123 como ✅ em `docs/TASK.md` com a data de cada conclusão; mantenha o bloqueio do hosted registrado no runbook.

- [ ] **Step 4: Commitar**

```bash
git add -A
git commit -m "chore: remove fluxo de senha e fecha tasks de OTP"
```
