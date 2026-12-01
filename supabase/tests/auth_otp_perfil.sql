begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- ============================================================
-- T1: check constraint de usuario.tipo aceita 'incompleto'
-- ============================================================
insert into auth.users (id, email, raw_user_meta_data)
values ('11111111-1111-1111-1111-111111111101', 't1@beleza.app', jsonb_build_object('tipo', 'incompleto'));

select is(
  (select tipo from public.usuario where id = '11111111-1111-1111-1111-111111111101'),
  'incompleto',
  'T1: usuario_tipo_check aceita incompleto'
);

-- ============================================================
-- T2: handle_new_user sem metadata -> usuario.tipo = 'incompleto', sem linha em cliente
-- ============================================================
insert into auth.users (id, email, raw_user_meta_data)
values ('11111111-1111-1111-1111-111111111102', 't2@beleza.app', '{}'::jsonb);

select is(
  (select tipo from public.usuario where id = '11111111-1111-1111-1111-111111111102'),
  'incompleto',
  'T2: handle_new_user sem metadata cria usuario com tipo incompleto'
);

select ok(
  not exists (
    select 1
      from public.cliente c
     where c.usuario_id = '11111111-1111-1111-1111-111111111102'::uuid
  ),
  'T2: handle_new_user sem metadata nao cria linha em cliente'
);

-- ============================================================
-- T3: metadata tipo = 'admin' -> usuario.tipo = 'incompleto'
-- ============================================================
insert into auth.users (id, email, raw_user_meta_data)
values ('11111111-1111-1111-1111-111111111103', 't3@beleza.app', jsonb_build_object('tipo', 'admin'));

select is(
  (select tipo from public.usuario where id = '11111111-1111-1111-1111-111111111103'),
  'incompleto',
  'T3: metadata tipo admin resulta em usuario incompleto'
);

-- ============================================================
-- T4: definir_tipo_conta('cliente') -> tipo = 'cliente' e 1 linha em cliente
-- ============================================================
insert into auth.users (id, email, raw_user_meta_data)
values ('11111111-1111-1111-1111-111111111104', 't4@beleza.app', '{}'::jsonb);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111104';

select public.definir_tipo_conta('cliente');

select is(
  (select tipo from public.usuario where id = '11111111-1111-1111-1111-111111111104'),
  'cliente',
  'T4: definir_tipo_conta cliente define tipo cliente'
);

select is(
  (select count(*) from public.cliente where usuario_id = '11111111-1111-1111-1111-111111111104'::uuid),
  1,
  'T4: definir_tipo_conta cliente cria uma linha em cliente'
);

-- ============================================================
-- T5: segunda chamada com o mesmo tipo -> idempotente, sem duplicar linha em cliente
-- ============================================================
select public.definir_tipo_conta('cliente');

select is(
  (select tipo from public.usuario where id = '11111111-1111-1111-1111-111111111104'),
  'cliente',
  'T5: segunda chamada com mesmo tipo mantem tipo cliente'
);

select is(
  (select count(*) from public.cliente where usuario_id = '11111111-1111-1111-1111-111111111104'::uuid),
  1,
  'T5: segunda chamada com cliente nao duplica linha em cliente'
);

-- ============================================================
-- T6: definir_tipo_conta('admin') deve lançar exceção
-- ============================================================
select throws_ok(
  'SELECT public.definir_tipo_conta(''admin'')',
  'P0001',
  NULL,
  'T6: definir_tipo_conta rejeita tipo admin'
);

-- ============================================================
-- T7: update public.usuario set tipo='admin' por authenticated é negado
-- ============================================================
reset role;

insert into auth.users (id, email, raw_user_meta_data)
values ('11111111-1111-1111-1111-111111111105', 't5@beleza.app', '{}'::jsonb);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111105';

update public.usuario set tipo = 'admin' where id = '11111111-1111-1111-1111-111111111105';

select is(
  (select tipo from public.usuario where id = '11111111-1111-1111-1111-111111111105'),
  'incompleto',
  'T7: authenticated nao pode update direto em usuario.tipo'
);

-- ============================================================
-- T8: cliente antigo sem linha em public.cliente é reparado pela RPC
-- ============================================================
reset role;

insert into auth.users (id, email, raw_user_meta_data)
values ('11111111-1111-1111-1111-111111111106', 't6@beleza.app', jsonb_build_object('tipo', 'cliente', 'nome', 'Cliente Teste'));

delete from public.cliente where usuario_id = '11111111-1111-1111-1111-111111111106'::uuid;

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111106';

select public.atualizar_dados_cliente('Cliente Atualizado', '81999999999');

select is(
  (select nome from public.cliente where usuario_id = '11111111-1111-1111-1111-111111111106'::uuid),
  'Cliente Atualizado',
  'T8: RPC repara cliente antigo sem linha e salva o nome'
);

select is(
  (select telefone from public.cliente where usuario_id = '11111111-1111-1111-1111-111111111106'::uuid),
  '81999999999',
  'T8: RPC salva o telefone do cliente reparado'
);

select * from finish();
rollback;
