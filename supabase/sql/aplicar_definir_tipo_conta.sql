-- ============================================================
-- 20261108001000 - Auth OTP: perfil incompleto e RPC definir_tipo_conta
-- Versão atualizada: permite mudança de tipo de conta
-- Aplique este script no Supabase Dashboard > SQL Editor
-- ============================================================

-- Amplia o CHECK de usuario.tipo com o estado 'incompleto'.
alter table public.usuario
  drop constraint if exists usuario_tipo_check;

alter table public.usuario
  add constraint usuario_tipo_check
  check (tipo in ('cliente', 'profissional', 'admin', 'incompleto'));

-- ------------------------------------------------------------
-- Perfil criado automaticamente no signup do Supabase Auth.
-- Sem tipo informado (ou tipo invalido, ou 'admin') o perfil nasce 'incompleto'.
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(nullif(new.raw_user_meta_data->>'tipo', ''), 'incompleto');
  v_nome text := coalesce(nullif(new.raw_user_meta_data->>'nome', ''), split_part(new.email, '@', 1));
begin
  if v_tipo not in ('cliente', 'profissional') then
    v_tipo := 'incompleto';
  end if;

  insert into public.usuario (id, tipo, email)
  values (new.id, v_tipo, new.email)
  on conflict (id) do nothing;

  if v_tipo = 'cliente' then
    insert into public.cliente (usuario_id, nome, telefone)
    values (new.id, v_nome, nullif(new.raw_user_meta_data->>'telefone', ''))
    on conflict (usuario_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- RPC de definicao de tipo de conta (perfil incompleto).
-- VERSÃO ATUALIZADA: permite mudança de tipo de cliente para profissional
-- e vice-versa. Registra log de auditoria na mudança.
-- ------------------------------------------------------------
create or replace function public.definir_tipo_conta(p_tipo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_atual text;
  v_email text;
begin
  if p_tipo not in ('cliente', 'profissional') then
    raise exception 'Tipo de conta inválido: use cliente ou profissional.' using errcode = 'P0001';
  end if;

  select tipo, email into v_atual, v_email
  from public.usuario
  where id = auth.uid();

  if v_atual is null or v_atual = 'admin' then
    raise exception 'Perfil sem tipo definido para prosseguir com o cadastro.' using errcode = 'P0001';
  end if;

  -- Se já tem o mesmo tipo, apenas confirma (idempotente)
  if v_atual = p_tipo then
    return;
  end if;

  -- Permite mudança de tipo (cliente <-> profissional)
  update public.usuario
     set tipo = p_tipo,
         atualizado_em = now()
   where id = auth.uid();

  if p_tipo = 'cliente' then
    insert into public.cliente (usuario_id, nome, telefone)
    values (auth.uid(), split_part(v_email, '@', 1), null)
    on conflict (usuario_id) do nothing;
  end if;

  insert into public.log_auditoria (ator_usuario_id, acao, entidade, entidade_id, detalhe_json)
  values (auth.uid(), 'tipo_definido', 'usuario', auth.uid(), jsonb_build_object('tipo', p_tipo, 'tipo_anterior', v_atual));

  return;
end;
$$;

revoke all on function public.definir_tipo_conta(text) from public;
grant execute on function public.definir_tipo_conta(text) to authenticated;

-- ------------------------------------------------------------
-- 20261109000100 - Adicionar rua e numero na tabela profissional
-- ------------------------------------------------------------
alter table public.profissional
  add column if not exists rua text,
  add column if not exists numero text;

comment on column public.profissional.rua is 'Rua do endereço de referência do profissional';
comment on column public.profissional.numero is 'Número do endereço de referência do profissional';

insert into public.log_auditoria (ator_usuario_id, acao, entidade, entidade_id, detalhe_json)
values (
  null,
  'migracao_adicionar_rua_numero_profissional',
  'profissional',
  null,
  jsonb_build_object('acao', 'add_columns', 'colunas', '{rua, numero}'::text[])
);

-- ============================================================
-- Fim do script
-- ============================================================
