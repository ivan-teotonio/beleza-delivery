# Rework OTP nativo sobre main Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir a implementação de código de acesso de 1 ano já publicada no `origin/main` pelo OTP nativo do Supabase Auth de 6 dígitos/4800 s, preservando os fixes posteriores do remoto e removendo por completo o mecanismo antigo.

**Architecture:** Trabalhar a partir de `origin/main` (não da branch antiga), em worktree novo. `signInWithOtp`/`verifyOtp` continuam sendo a única autoridade de autenticação; `_incompleto` + RPC `definir_tipo_conta` mantêm o cadastro em etapas; RLS continua sendo a fronteira de autorização. Tabela `codigo_acesso`, Edge Functions e atalho `000000` são removidos por migration e por deleção de arquivos; sessões já emitidas não são revogadas.

**Tech Stack:** React Native 0.88 + Expo ~58 (Android), Expo Router ~58, TypeScript ~6.0, `@supabase/supabase-js` ^2.119, Postgres/Supabase (RLS + RPC), Vitest ^5.1, pgTAP, Supabase CLI.

**Spec:** `docs/superpowers/specs/2026-11-24-rework-otp-nativo-sobre-main-design.md`. Referência de implementação já verificada: commit `d60f0ee` (o código antigo de OTP nativo, incluindo os três fixes da revisão final).

## Global Constraints

- Código de **6 dígitos**; validade de **4800 segundos (80 minutos)** no servidor — o app só exibe o contador. A validade de 1 ano do `main` é proibida.
- Reenvio mínimo de **60 segundos** (`auth.email.max_frequency = "1m"`); sem retry automático em 429.
- **Sem senha em nenhum ponto**: proibido `signUp` com password, `signInWithPassword`, `resetPasswordForEmail`, `exchangeCodeForSession`, `updateUser({ password })` e telas de recuperação/redefinição.
- `Confirm email` desligado; cadastro habilitado; autenticação por senha desligada no projeto hospedado (checklist manual no runbook).
- Template *Magic Link* contém `{{ .Token }}` e o texto "Válido por 80 minutos."; sem `{{ .ConfirmationURL }}`.
- Admin nunca vem de metadata do cliente: seed promove com `update public.usuario set tipo = 'admin'`; RPC só aceita `cliente|profissional`.
- Cliente não precisa de endereço para concluir o perfil; endereço obrigatório antes da primeira solicitação.
- Profissional permanece `pendente` e fora da busca até aprovação + faixas válidas.
- Nenhum OTP em código, log, toast, notificação ou cache SQLite. Mensagens em português; alvos ≥ 48 dp, contraste AA, rótulos TalkBack.
- Repositório plano (`app/`, `src/`, `supabase/`): não reorganizar para monorepo.
- **Nenhum push, merge, deploy, escrita remota no Supabase hospedado ou mudança em `package.json` sem autorização explícita.** CLI do Supabase ausente: `supabase db test` e E2E são pré-requisitos pendentes, nunca PASS reivindicado.
- `npm run doctor` falha por 12 patches Expo preexistentes em `package.json` não alterado: registrar, não corrigir.

## Review Focus

- **Código com 1 ano ainda vivo:** nenhuma tela, API, migration ou doc pode continuar oferecendo `codigo_acesso`/`solicitarCodigoAcesso`/`validar-codigo-acesso`/`000000` — verificação por grep na Task 10.
- **Sessões já emitidas:** não são revogadas (decisão do responsável); o runbook deve dizer isso explicitamente para ninguém executar revogação destrutiva — Task 2.
- **Código vencido/reutilizado/reenviado em <60 s:** mensagem expirado, segunda verificação falha, botão de reenvio desabilitado — Tasks 4, 5, 6, 8.
- **Conta `incompleto` e escalada de tipo:** sem tipo, vai para `/escolher-tipo` e não acessa tabs; RPC e RLS negam `admin` — Tasks 3, 4, 7, 9.
- **Perda dos fixes do remoto:** `encerrarTodasAsSessoes` + UI em `perfil.tsx`, `grant select` em `profissional` e log de causa do fetch devem continuar presentes após o port — Tasks 6, 7 e verificação na Task 10.
- **Falha de perfil após código aceito:** não pode aparecer como "código incorreto"; o fluxo navega para `/` — Task 8 (`fluxo-otp.ts`).
- **Recarga de perfil após mutação:** `recarregarPerfil()` drena fetch em andamento e busca fresco — Task 7 (`carregador.ts`).

## File Structure

| Arquivo | Responsabilidade neste rework |
|---|---|
| `docs/superpowers/specs/2026-11-24-rework-otp-nativo-sobre-main-design.md` | Autoridade do rework (já aprovado e commitado em `d60f0ee`) |
| `docs/rfc/2026-11-24-otp-email.md`, `docs/SPEC.md`, `docs/CONSTITUTION.MD`, `docs/PLAN.md`, `docs/TASK.md` | Uma única versão documental; tasks T713–T722; T114–T119/T703/T712 superadas |
| `supabase/config.toml`, `supabase/templates/codigo-otp.html`, `docs/runbook-supabase-auth.md` | OTP local 4800 s/6 dígitos e checklist hosted (inclui remoção das functions e não revogação de sessões) |
| `supabase/migrations/20261108001000_auth_otp_perfil_incompleto.sql`, `supabase/tests/auth_otp_perfil.sql` | `incompleto`, RPC `definir_tipo_conta`, pgTAP com `plan(10)` |
| `supabase/migrations/20261124130000_remove_codigo_acesso.sql` | Drop de `codigo_acesso`, função de limpeza e job pg_cron |
| `supabase/functions/**` (deletar), `src/lib/codigoAcesso.ts`/`.test.ts` (deletar), `app/(auth)/codigo-acesso.tsx` (deletar) | Fim do mecanismo antigo |
| `src/lib/otp.ts`, `routes.ts`, `types.ts`, `errors.ts`, `fluxo-otp.ts`, `carregador.ts`, `api.ts` + testes | Lógica OTP, erros, orquestração e API nativa |
| `src/providers/SessionProvider.tsx`, `app/(app)/_layout.tsx`, `app/(app)/(tabs)/perfil.tsx` | Guard de conta incompleta, coalescência de perfil, logout global preservado |
| `app/(auth)/entrar.tsx`, `confirmar-codigo.tsx`, `escolher-tipo.tsx`, `cadastro.tsx` | Fluxo em etapas; `recuperar.tsx` deletada |

---

### Task 1: Base de rework e documentação única (T713)

**Files:**
- Create: `docs/rfc/2026-11-24-otp-email.md`
- Modify: `docs/SPEC.md`, `docs/CONSTITUTION.MD`, `docs/PLAN.md`, `docs/TASK.md`
- Create: `docs/superpowers/plans/2026-11-24-rework-otp-nativo-sobre-main.md`

**Interfaces:**
- Consumes: `d60f0ee` (docs da implementação antiga) e `origin/main` (docs v1.5/v4.0).
- Produces: tasks T713–T722 ⬜ (mapa: T114→T713, T115→T714, T116→T715, T117→T716, T118→T717, T119→T718, T120→T719, T121→T720, T122→T721, T123→T722); T114–T119, T703 e T712 marcados **superados** com data e ponteiro para T713–T722; C04 = OTP 4800 s; C19 sem exceção de `codigo_acesso`.

- [ ] **Step 1: Preparar o base sem tocar no HEAD destacado**

Neste worktree, faça `git add docs/superpowers/plans/2026-11-24-rework-otp-nativo-sobre-main.md; git commit -m "docs: plano do rework de OTP nativo"` e crie o branch de backup com `git branch backup-otp-email-d60f0ee HEAD`. Use a skill `using-git-worktrees`: rode `git fetch origin main` e crie um worktree novo com branch `rework-otp-nativo` a partir de `origin/main`. Copie o plano para o worktree novo com `git show backup-otp-email-d60f0ee:docs/superpowers/plans/2026-11-24-rework-otp-nativo-sobre-main.md > docs/superpowers/plans/2026-11-24-rework-otp-nativo-sobre-main.md`. Todo o resto do plano roda nesse worktree novo.

Run: `git rev-parse HEAD; git rev-parse origin/main; git status --short`
Expected: mesmo SHA; worktree limpo. Nenhum push.

- [ ] **Step 2: Portar e reconcilar os documentos**

Copie de `d60f0ee` a RFC e os textos de SPEC v2.0, CONSTITUTION v1.4, PLAN v4.1 e o plano antigo (`git show d60f0ee:<path> > <path>`), preservando do `main`: histórico/versões mais altas quando aplicável, T102/T103 reabertas, e C19. Aplique: C04 = OTP de 6 dígitos/4800 s; C19 reescrita sem a exceção da tabela removida; RF02/RF03/RNF01/CU 1.2/CU 1.4/CU 1.5 do OTP; contrato Auth no PLAN; SPEC v2.1 como versão única (data 2026-11-24); TASK v4.1 com T713–T722 ⬜ e as tasks superadas conforme o bloco Interfaces. Registre no changelog que o mecanismo de 1 ano foi removido e que sessões antigas não são revogadas.

- [ ] **Step 3: Verificar e commitar**

Run: `git diff --check; git grep -n '4800' -- docs/SPEC.md docs/PLAN.md docs/CONSTITUTION.MD docs/TASK.md; git grep -n 'T722' -- docs/TASK.md`
Expected: sem erros de diff; `4800` presente; T722 presente.

```bash
git add docs/rfc/2026-11-24-otp-email.md docs/SPEC.md docs/CONSTITUTION.MD docs/PLAN.md docs/TASK.md docs/superpowers/plans/2026-11-24-rework-otp-nativo-sobre-main.md
git commit -m "docs: reconcilia documentacao para OTP nativo de 80 min"
```

### Task 2: Config local, runbook e remoção do mecanismo antigo em banco (T714)

**Files:**
- Create: `supabase/config.toml`, `supabase/templates/codigo-otp.html`, `docs/runbook-supabase-auth.md`, `supabase/migrations/20261124130000_remove_codigo_acesso.sql`
- Delete: `supabase/functions/solicitar-codigo-acesso/index.ts`, `supabase/functions/validar-codigo-acesso/index.ts`

**Interfaces:**
- Consumes: Task 1 (`PLAN.md` contrato Auth).
- Produces: `auth.email.otp_expiry = 4800`, `otp_length = 6`, `max_frequency = "1m"`, `enable_confirmations = false`, `enable_signup = true`; template com `{{ .Token }}`; migration que remove `public.codigo_acesso`, `public.limpar_codigos_acesso_expirados()` e o job `limpar-codigos-acesso`; runbook com etapa manual de remoção das functions no hosted e a decisão de não revogar sessões.

- [ ] **Step 1: Portar config e template**

Copie `supabase/config.toml` e `supabase/templates/codigo-otp.html` de `d60f0ee`. Não configure `auth.email.smtp.*` (stack local usa Inbucket).

- [ ] **Step 2: Escrever a migration de remoção**

Crie `supabase/migrations/20261124130000_remove_codigo_acesso.sql` com: `select cron.unschedule('limpar-codigos-acesso')` dentro de `do $$ ... exception when others then raise notice ... end $$;`; `drop function if exists public.limpar_codigos_acesso_expirados();`; `drop table if exists public.codigo_acesso;`. **Não apague** a migration histórica `20261119120000_codigo_acesso.sql`.

- [ ] **Step 3: Atualizar o runbook**

Copie `docs/runbook-supabase-auth.md` de `d60f0ee` e acrescente, antes do bloqueio final: (6) remover as duas Edge Functions do projeto hospedado após aprovação; (7) códigos antigos deixam de valer; sessões JWT/refresh já emitidas **não são revogadas** (decisão registrada); novos logins usam OTP nativo; (8) confirmar que nenhum cliente chama mais `/codigo-acesso`.

- [ ] **Step 4: Remover as functions do repositório e verificar**

Exclua os dois diretórios de functions.

Run: `git diff --check; git grep -nE 'otp_expiry = 4800|otp_length = 6|max_frequency = "1m"|enable_confirmations = false' -- supabase/config.toml; git grep -n '\{\{ \.Token \}\}' -- supabase/templates/codigo-otp.html; git grep -n 'nao sao revogadas' -- docs/runbook-supabase-auth.md`
Expected: 4 chaves, placeholder e a nota presentes; nenhum erro.

- [ ] **Step 5: Commitar**

```bash
git add -A supabase/config.toml supabase/templates/codigo-otp.html supabase/migrations/20261124130000_remove_codigo_acesso.sql supabase/functions docs/runbook-supabase-auth.md
git commit -m "feat: configura OTP nativo e remove mecanismo de codigo antigo"
```

### Task 3: Perfil incompleto, RPC e pgTAP (T715)

**Files:**
- Create: `supabase/migrations/20261108001000_auth_otp_perfil_incompleto.sql`, `supabase/tests/auth_otp_perfil.sql`

**Interfaces:**
- Consumes: Task 2; `supabase/migrations/20261108000100_base_perfis.sql:100-131` (`handle_new_user`).
- Produces: `public.definir_tipo_conta(p_tipo text) returns void` (`SECURITY DEFINER`, `GRANT EXECUTE TO authenticated`, `REVOKE FROM public`); `usuario.tipo` aceita `incompleto`; pgTAP `select plan(10)`.

- [ ] **Step 1: Portar os arquivos e conferir o teste**

Copie os dois arquivos de `d60f0ee`. Confirme que o pgTAP cobre: check aceita `incompleto`; sem metadata → `incompleto` sem linha em `cliente`; metadata `admin` → `incompleto`; `definir_tipo_conta('cliente')` cria 1 cliente; segunda chamada é idempotente; `admin` e update direto falham; demais casos do plano original.

- [ ] **Step 2: Tentar rodar o pgTAP e registrar o bloqueio**

Run: `supabase db test`
Expected: pré-requisito indisponível nesta máquina (CLI ausente). Registre a falha como **pendente**, nunca como PASS.

- [ ] **Step 3: Commitar**

```bash
git add supabase/migrations/20261108001000_auth_otp_perfil_incompleto.sql supabase/tests/auth_otp_perfil.sql
git commit -m "feat: perfil incompleto e RPC definir_tipo_conta"
```

### Task 4: Tipos, rotas e helpers OTP (T716)

**Files:**
- Modify: `src/lib/types.ts`, `src/lib/routes.ts`
- Create: `src/lib/otp.ts`, `src/lib/otp.test.ts`, `src/lib/routes.test.ts`

**Interfaces:**
- Consumes: Task 3 (`usuario.tipo = 'incompleto'`).
- Produces: `TipoConta` com `'incompleto'`; `rotaInicial('incompleto', false) === '/escolher-tipo'`; de `src/lib/otp.ts`: `OTP_TAMANHO = 6`, `OTP_VALIDADE_SEGUNDOS = 4800`, `REENVIO_INTERVALO_SEGUNDOS = 60`, `normalizarCodigo`, `codigoValido`, `segundosRestantes`, `podeReenviar`, `formatarContador` (`MM:SS`, minutos não limitados a 59).

- [ ] **Step 1: Escrever os testes falhando**

Em `src/lib/otp.test.ts`: `normalizarCodigo('1a2-3 4\n5 6 7') === '123456'`; `codigoValido('123456') === true` e `'12345' === false`; `segundosRestantes(t, t + 4800000) === 0` e `segundosRestantes(t, t + 1000) === 4799`; `podeReenviar(t, t + 59000) === false` e `(t, t + 60000) === true`; `formatarContador(4800) === '80:00'` e `formatarContador(45) === '00:45'`. Em `routes.test.ts`: `rotaInicial('incompleto', false) === '/escolher-tipo'`, `('admin', false) === '/aprovacoes'`, `('cliente', false) === '/inicio'`.

- [ ] **Step 2: Rodar e confirmar a falha**

Run: `npm test -- src/lib/otp.test.ts src/lib/routes.test.ts`
Expected: FAIL (módulo `./otp` ausente; rota de `incompleto` ainda é `/inicio`).

- [ ] **Step 3: Implementar**

Porte `src/lib/otp.ts` de `d60f0ee`; em `types.ts` acrescente `'incompleto'`; em `routes.ts` inclua `'/escolher-tipo'` em `RotaInicial` e o ramo `incompleto` antes dos demais.

- [ ] **Step 4: Rodar e confirmar a aprovação**

Run: `npm test -- src/lib/otp.test.ts src/lib/routes.test.ts; npm run typecheck`
Expected: PASS e `tsc --noEmit` exit 0.

- [ ] **Step 5: Commitar**

```bash
git add src/lib/types.ts src/lib/routes.ts src/lib/otp.ts src/lib/otp.test.ts src/lib/routes.test.ts
git commit -m "feat: tipo incompleto e helper de contagem do OTP"
```

### Task 5: Mensagens de erro do OTP (T717)

**Files:**
- Modify: `src/lib/errors.ts`
- Test: `src/lib/errors.test.ts`

**Interfaces:**
- Consumes: nada além de `mensagemErro` existente.
- Produces: textos exatos em português para OTP expirado, inválido, limite de tentativas (inclui `status === 429` em `Error` e objeto, e a frase "only request this after"), credenciais inválidas; precedência da regra de limite sobre OTP expirado/inválido.

- [ ] **Step 1: Escrever os testes falhando**

Copie os testes de `src/lib/errors.test.ts` de `d60f0ee`, garantindo os casos: `'OTP expired'`, `'Invalid OTP'`, `'email rate limit exceeded'`, `'invalid login credentials'`, `{ status: 429, message: 'For security purposes, you can only request this after 60 seconds.' }` e um `Error` com `status = 429`.

- [ ] **Step 2: Rodar e confirmar a falha**

Run: `npm test -- src/lib/errors.test.ts`
Expected: FAIL (texto cru em inglês/objeto com status 429 não traduzido).

- [ ] **Step 3: Implementar**

Porte `src/lib/errors.ts` de `d60f0ee`: `LIMITE_TENTATIVAS`, verificação de `status === 429` tanto em `Error` quanto em objeto, regex `/rate limit|too many requests|only request this after/i` antes das regras de expirado/inválido, e remoção de mensagens de senha.

- [ ] **Step 4: Rodar e confirmar a aprovação**

Run: `npm test -- src/lib/errors.test.ts`
Expected: PASS.

- [ ] **Step 5: Commitar**

```bash
git add src/lib/errors.ts src/lib/errors.test.ts
git commit -m "feat: traduz erros de OTP para portugues"
```

### Task 6: API nativa sem senha, preservando logout global (T718)

**Files:**
- Modify: `src/lib/api.ts`, `src/lib/supabase.ts`
- Test: `src/lib/api.test.ts`

**Interfaces:**
- Consumes: Task 5 (`mensagemErro`), Task 4 (`OTP_TAMANHO`).
- Produces: `enviarCodigo(email: string): Promise<{ enviadoEmMs: number }>`; `verificarCodigo(email: string, token: string): Promise<Session>`; `definirTipoConta(tipo: 'cliente' | 'profissional'): Promise<void>`; `sairDeTodosOsDispositivos(): Promise<void>` preservado; remoção de `solicitarCodigoAcesso`, `entrarComCodigo`, `ErroCooldownCodigo`, `TipoCadastro`, `SolicitarCodigoInput`, `SolicitarCodigoResultado`, `chamarFunction` e de qualquer API de senha. `meuPerfil()` e `atualizarDadosCliente()` inalterados.

- [ ] **Step 1: Escrever os testes falhando**

Copie `src/lib/api.test.ts` de `d60f0ee` e acrescente um teste asserting que `sairDeTodosOsDispositivos()` ainda chama o endpoint global de logout com `SUPABASE_URL` (contrato preservado do remoto). Use `vi.mock('./supabase', ...)` com `signInWithOtp`, `verifyOtp`, `signOut` e `rpc` como `vi.fn()`.

- [ ] **Step 2: Rodar e confirmar a falha**

Run: `npm test -- src/lib/api.test.ts`
Expected: FAIL (`solicitarCodigoAcesso` presente; funções OTP ausentes).

- [ ] **Step 3: Implementar**

Substitua o bloco de autenticação de `api.ts` pelo de `d60f0ee` (`signInWithOtp` com `shouldCreateUser: true`; `verifyOtp` com `type: 'email'`; `rpc('definir_tipo_conta', { p_tipo: tipo })`; `falha()` com `mensagemErro`). Mantenha `sair()` e `sairDeTodosOsDispositivos()` do remoto e o `console.warn` em `__DEV__` da rota global de logout. Mantenha `SUPABASE_ANON_KEY` exportado em `src/lib/supabase.ts`.

- [ ] **Step 4: Rodar, checar senha e commitar**

Run: `npm test -- src/lib/api.test.ts; npm run typecheck; git grep -nE 'signInWithPassword|resetPasswordForEmail|exchangeCodeForSession|solicitarCodigoAcesso|entrarComCodigo' -- src/lib/api.ts`
Expected: testes PASS, typecheck exit 0, grep sem ocorrências.

```bash
git add src/lib/api.ts src/lib/api.test.ts src/lib/supabase.ts
git commit -m "feat: API de OTP nativo substitui codigo de acesso"
```

### Task 7: Sessão, coalescência de perfil e guard de conta incompleta (T719)

**Files:**
- Modify: `src/providers/SessionProvider.tsx`, `app/(app)/_layout.tsx`, `app/(app)/(tabs)/perfil.tsx`
- Create: `src/lib/carregador.ts`, `src/lib/carregador.test.ts`

**Interfaces:**
- Consumes: Task 4 (`TipoConta` com `incompleto`), Task 6 (`sairDeTodosOsDispositivos`).
- Produces: `useSession().cadastroIncompleto: boolean` e `carregar`/`recarregar` via `criarCarregadorCoalescido<T>(buscar: () => Promise<T>): CarregadorCoalescido<T>`; `encerrarTodasAsSessoes` preservado; conta `incompleto` nunca renderiza tabs.

- [ ] **Step 1: Escrever os testes falhando**

Copie `src/lib/carregador.test.ts` de `d60f0ee`: duas chamadas concorrentes a `carregar()` disparam `buscar` uma vez; `recarregar()` com busca em andamento drena a anterior e dispara uma segunda busca.

- [ ] **Step 2: Rodar e confirmar a falha**

Run: `npm test -- src/lib/carregador.test.ts`
Expected: FAIL (módulo ausente).

- [ ] **Step 3: Implementar e integrar**

Porte `src/lib/carregador.ts` de `d60f0ee`. Em `SessionProvider.tsx`, mantenha `encerrarTodasAsSessoes` do remoto, acrescente `cadastroIncompleto`, substitua o ref booleano por uma instância única do helper (`useMemo(..., [])`) e exponha `carregarPerfil = helper.carregar` e `recarregarPerfil = helper.recarregar`, preservando corpo de busca/cache/erros e `onAuthStateChange`. Em `app/(app)/_layout.tsx`, insira `if (cadastroIncompleto) return <Redirect href="/escolher-tipo" />;` após o bloco de `erroPerfil` e antes de `precisaOnboarding`. Em `perfil.tsx`, preserve o botão "Sair de todos os dispositivos" do remoto.

- [ ] **Step 4: Rodar e confirmar a aprovação**

Run: `npm test -- src/lib/carregador.test.ts; npm run typecheck`
Expected: PASS e typecheck exit 0.

- [ ] **Step 5: Commitar**

```bash
git add src/providers/SessionProvider.tsx "app/(app)/_layout.tsx" "app/(app)/(tabs)/perfil.tsx" src/lib/carregador.ts src/lib/carregador.test.ts
git commit -m "feat: sessao com guard de conta incompleta e perfil coalescido"
```

### Task 8: Telas de e-mail, código e orquestração pós-verificação (T720)

**Files:**
- Modify: `app/(auth)/entrar.tsx`
- Create: `app/(auth)/confirmar-codigo.tsx`, `src/lib/fluxo-otp.ts`, `src/lib/fluxo-otp.test.ts`
- Delete: `app/(auth)/codigo-acesso.tsx`, `src/lib/codigoAcesso.ts`, `src/lib/codigoAcesso.test.ts`

**Interfaces:**
- Consumes: Task 6 (`enviarCodigo`, `verificarCodigo`), Task 7 (`recarregarPerfil`), Task 4 (`otp.ts`, `rotaInicial`), `meuPerfil()` existente.
- Produces: `/entrar` (só e-mail) → `/confirmar-codigo?email=...&enviadoEm=...`; `concluirVerificacao(email, codigo, deps)` com `deps: { verificarCodigo, meuPerfil, recarregarPerfil, navegar }`; navegação para `rotaInicial(...)` ou `/` em falha pós-verificação.

- [ ] **Step 1: Escrever os testes falhando**

Copie `src/lib/fluxo-otp.test.ts` de `d60f0ee`: verificação rejeitada propaga o erro e não navega; falha de `meuPerfil` após verificação aceita navega para `'/'` uma vez sem rejeitar; sucesso navega para `'/inicio'`.

- [ ] **Step 2: Rodar e confirmar a falha**

Run: `npm test -- src/lib/fluxo-otp.test.ts`
Expected: FAIL (módulo ausente).

- [ ] **Step 3: Implementar os arquivos portados**

Copie `src/lib/fluxo-otp.ts` e `app/(auth)/confirmar-codigo.tsx` de `d60f0ee`. Mantenha contador `formatarContador(segundosRestantes(...))`, campo `autoComplete="one-time-code"`, botões com `minHeight: 48`, reenvio com `podeReenviar`, e `concluirVerificacao` dentro do `try/catch` da tela.

- [ ] **Step 4: Reescrever `/entrar` e remover o fluxo antigo**

Em `entrar.tsx`, remova `solicitarCodigoAcesso`, `ErroCooldownCodigo`, parâmetros `demo`/`codigo_demo` e a navegação para `/codigo-acesso`; use `enviarCodigo` e navegue para `/confirmar-codigo` com `email` e `enviadoEm`. Mantenha os atalhos de preenchimento dos mesmos e-mails demo, agora gated por `EXPO_PUBLIC_ENABLE_DEMO`, sem código `000000`. Exclua os três arquivos do mecanismo antigo listados em Files.

- [ ] **Step 5: Rodar e confirmar a aprovação**

Run: `npm test -- src/lib/fluxo-otp.test.ts; npm run typecheck; git grep -nE 'codigo-acesso|codigoAcesso|000000' -- app src`
Expected: testes PASS, typecheck exit 0, grep sem ocorrências.

- [ ] **Step 6: Commitar**

```bash
git add "app/(auth)/entrar.tsx" "app/(auth)/confirmar-codigo.tsx" src/lib/fluxo-otp.ts src/lib/fluxo-otp.test.ts
git add -u "app/(auth)/codigo-acesso.tsx" src/lib/codigoAcesso.ts src/lib/codigoAcesso.test.ts
git commit -m "feat: tela de email e confirmacao por OTP nativo"
```

### Task 9: Escolha de tipo e perfil em etapas (T721)

**Files:**
- Modify: `app/(auth)/escolher-tipo.tsx`, `app/(auth)/cadastro.tsx`
- Delete: `app/(auth)/recuperar.tsx`

**Interfaces:**
- Consumes: Task 6 (`definirTipoConta`), Task 7 (`recarregarPerfil`, `tipo`), `atualizarDadosCliente` existente.
- Produces: `/escolher-tipo` grava o tipo; `/cadastro?etapa=perfil` completa nome/telefone do cliente; profissional vai para `/onboarding-profissional`; sem rota de recuperação de senha.

- [ ] **Step 1: Portar os dois arquivos**

Copie `escolher-tipo.tsx` e `cadastro.tsx` de `d60f0ee`, substituindo integralmente as versões do remoto. Confirme: RPC `definir_tipo_conta(item.tipo)`; cards desabilitados durante `carregando`; `FormError` com `mensagemErro`; `/cadastro` com guarda `if (tipo !== 'cliente') return <Redirect href="/inicio" />;` depois dos hooks, campos nome/telefone/aceite LGPD e `atualizarDadosCliente(nome, onlyDigits(telefone))`.

- [ ] **Step 2: Excluir a tela de recuperação repurposada e verificar**

Exclua `app/(auth)/recuperar.tsx` (no remoto ela virou entrada de código; no novo fluxo `/entrar` já faz isso).

Run: `npm run typecheck; npm test; git grep -nE 'recuperar|Esqueci minha senha|redefinir-senha' -- app src`
Expected: typecheck exit 0, testes verdes, grep sem ocorrências.

- [ ] **Step 3: Commitar**

```bash
git add -u "app/(auth)/recuperar.tsx"
git add "app/(auth)/escolher-tipo.tsx" "app/(auth)/cadastro.tsx"
git commit -m "feat: perfil em etapas apos escolha de tipo"
```

### Task 10: Verificação final, status das tasks e fechamento (T722)

**Files:**
- Modify: `docs/TASK.md`, `docs/runbook-supabase-auth.md`
- Delete (se ainda existirem): `app/redefinir-senha.tsx` e a linha `<Stack.Screen name="redefinir-senha" />` em `app/_layout.tsx`

**Interfaces:**
- Consumes: Tasks 1–9.
- Produces: nenhuma rota/chamada de senha ou de código antigo; T713–T722 ✅ com data e nota explícita de que pgTAP runtime e E2E seguem pendentes.

- [ ] **Step 1: Garantir a remoção completa**

Confirme que `app/redefinir-senha.tsx` e sua Stack.Screen não existem (o `main` já havia removido); se existirem, remova-as.

- [ ] **Step 2: Rodar a verificação completa**

Run: `npm run typecheck`
Expected: exit 0.

Run: `npm test`
Expected: exit 0; 44 testes (7 arquivos) ou mais.

Run: `npm run export:android`
Expected: exit 0.

Run: `npm run doctor`
Expected: exit 1 conhecido, apenas pelos 12 patches Expo preexistentes em `package.json` não alterado; registrar.

Run: `git grep -nE 'Esqueci minha senha|redefinir-senha|recuperarSenha|signInWithPassword|codigo_acesso|solicitarCodigoAcesso|entrarComCodigo|000000' -- app src supabase/functions`
Expected: nenhuma ocorrência fora da migration histórica e da migration de remoção (restrinja o grep a `app src supabase/functions`).

- [ ] **Step 3: Registrar o que não pôde ser validado**

Atualize `docs/runbook-supabase-auth.md` e `docs/TASK.md` com: `supabase db test` não executado (CLI ausente), E2E local/no dispositivo pendente, hosted/SMTP não confirmado, `doctor` preexistente. Marque T713–T722 como ✅ + `2026-11-24` **somente como conclusão de implementação**, repetindo a nota de pendência. Não altere tasks superadas além do registro já feito.

- [ ] **Step 4: Commitar**

```bash
git add -A docs/TASK.md docs/runbook-supabase-auth.md app
git commit -m "chore: fecha tasks do rework de OTP e registra pendencias"
```

- [ ] **Step 5: Entregar sem publicar**

Reporte SHA, estado do worktree e as pendências. Não faça push, PR, merge ou deploy: isso exige autorização explícita nova, após a revisão final do branch.
