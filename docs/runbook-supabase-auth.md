# Runbook — Supabase Auth (OTP de e-mail)

**Projeto:** beleza-delivery
**Data:** 2026-11-24
**Base:** `docs/SPEC.md` v2.0 · `docs/PLAN.md` v4.1 (contrato Auth) · `docs/CONSTITUTION.MD` v1.4 (C04)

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

## Bloqueio atual

- O responsável **não confirmou acesso** ao hosted/SMTP: não foi possível confirmar acesso ao projeto hospedado nem ao SMTP, e portanto não há como validar no remoto o template com `{{ .Token }}`, a expiração de 4800 s, o cadastro habilitado, o "Confirm email" desligado e a senha desligada.
- **Validação ponta a ponta só local por ora** — o ambiente local com Inbucket é o escopo de validação atual.
