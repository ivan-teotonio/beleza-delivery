# Runbook — Supabase Auth (OTP de e-mail)

**Projeto:** beleza-delivery
**Data:** 2026-11-24
**Base:** `docs/SPEC.md` v2.1 · `docs/PLAN.md` v5.1 (contrato Auth) · `docs/CONSTITUTION.MD` v1.5 (C04)

Este runbook é o checklist manual para o **projeto Supabase hospedado** antes de qualquer deploy. A configuração local versionada fica em `supabase/config.toml` e o template de e-mail em `supabase/templates/codigo-otp.html` (stack local com **Inbucket**, sem `auth.email.smtp.*`).

## 1. Acesso de administrador ao projeto Supabase

- [ ] Acessar o dashboard do Supabase com conta de administrador (equipe/owner) do projeto `beleza-delivery`.
- [ ] Confirmar que o projeto está no status **active**.

## 2. Provedor SMTP configurado e e-mail de teste que recebe mensagens

- [ ] Configurar o provedor SMTP em **Authentication → SMTP Settings** (host, porta, usuário, senha).
- [ ] Salvar o remetente verificado.
- [ ] Definir um **e-mail de teste** que realmente recebe as mensagens.
- [ ] Enviar e-mail de teste e confirmar recebimento no inbox do e-mail de teste.

## 3. Authentication → Providers → Email

- [ ] **Enable Signups**: habilitado (`auth.enable_signup = true` / `auth.email.enable_signup = true`).
- [ ] **Confirm email**: **desligado** (`auth.email.enable_confirmations = false`) — a validação do OTP confirma o e-mail.
- [ ] **Password**: **desligada** — sem senha no app.

## 4. Authentication → Email Templates

- [ ] Template **Magic Link**: com `{{ .Token }}` (código, não link) — `content_path = "./supabase/templates/codigo-otp.html"` — subject "Seu código de acesso".
- [ ] Template **Confirm signup**: com `{{ .Token }}` (por redundância) — `content_path = "./supabase/templates/codigo-otp.html"` — subject "Confirme seu e-mail".

## 5. Email OTP expiration

- [ ] **Email OTP expiration**: `4800` segundos (80 min) — `auth.email.otp_expiry = 4800`.
- [ ] Atenção: o mesmo valor vale para os links de **recovery** e **convite**.

## 6. Checklist antes de qualquer deploy

Executar este checklist manualmente no projeto hospedado antes de qualquer deploy:

- [ ] Seções 1 a 5 concluídas no projeto remoto.

## 7. Remoção do mecanismo antigo (códigos de acesso)

- [ ] **(6)** Remover as duas Edge Functions do projeto hospedado após aprovação.
- [ ] **(7)** Códigos antigos deixam de valer; **sessões JWT/refresh já emitidas nao sao revogadas** (decisão registrada); novos logins usam OTP nativo.
- [ ] **(8)** Confirmar que nenhum cliente chama mais /codigo-acesso.

## 8. Verificação final (2026-11-24 — conclusão da implementação)

Comandos executados neste branch (base `505cf02`; matriz registrada antes do commit de fechamento):

| Comando | Exit | Resultado observado |
|---------|------|---------------------|
| `npm run typecheck` | `0` | `tsc --noEmit`, sem erros. |
| `npm test` | `0` | `Test Files  7 passed (7)`; `Tests  49 passed (49)`. |
| `npm run export:android` | `0` | `Android Bundled 30601ms ... (1497 modules)`; `Exported: dist`. |
| `npm run doctor` | `1` (falha conhecida) | `19/20 checks passed. 1 checks failed.`; `12 packages out of date.` |
| `git grep -nE 'Esqueci minha senha\|redefinir-senha\|recuperarSenha\|signInWithPassword\|codigo_acesso\|solicitarCodigoAcesso\|entrarComCodigo\|000000' -- app src supabase/functions` | `0` (1 ocorrência benigna) | Único match: `src/theme/index.ts:34:  black: '#000000',` — token de cor do tema, **não** é OTP/código. Nenhum padrão de senha/código antigo/código de acesso do grep foi encontrado. |

- A remoção prévia foi confirmada: `app/redefinir-senha.tsx` e a `Stack.Screen` `redefinir-senha` **não existem**; nenhuma rota de recuperação de senha foi adicionada.
- Busca ampliada (`git grep -niE 'senha|password|c[óo]digo_acesso|edge function' -- app src supabase/functions`): somente `src/components/TextField.tsx:92` (`Mostrar senha`/`Ocultar senha`, rótulo genérico de componente sem chamadores com `secureTextEntry`) e `src/lib/api.test.ts:49` (`envia sem senha ou metadata`). Nenhum fluxo de senha no app.
- Restrições mantidas: app sem senha, OTP nunca gravado em logs/cache, textos em português, nenhuma escrita remota.

## Pendências registradas (não são PASS)

- **Runtime do pgTAP (`supabase db test`) não executado:** a CLI do Supabase está disponível via `npx --no-install supabase` (v3.4.0), mas a stack local/Postgres/Docker está indisponível (`ECONNREFUSED 127.0.0.1:54322`). O teste permanece **pendente**, nunca registrado como PASS.
- **E2E local/no dispositivo pendente:** o checklist ponta a ponta (envio/recebimento do OTP de 6 dígitos/4800 s, reenvio, sessão, logout global) não foi executado.
- **Hosted/SMTP/template não confirmado:** o responsável **não confirmou acesso** ao hosted/SMTP; não há como validar no remoto o template com `{{ .Token }}`, a expiração de 4800 s, o cadastro habilitado, o "Confirm email" desligado e a senha desligada. Nenhuma escrita remota foi feita neste rework.
- **Remoção das Edge Functions no projeto hospedado pendente** (seção 7): nenhuma remoção remota foi executada; depende de autorização explícita.
- **`npm run doctor` preexistente:** exit `1` por 12 patches Expo em `package.json` **não alterado** (ex.: `expo` encontrado `58.0.23`, esperado `~58.0.26`; `expo-router` `58.0.30`, esperado `~58.0.32`). Falha registrada, não corrigida.

**Status de fechamento:** T713–T722 marcadas como ✅ em `docs/TASK.md` **somente como conclusão da implementação**; as pendências acima permanecem em aberto antes de qualquer release/deploy.
