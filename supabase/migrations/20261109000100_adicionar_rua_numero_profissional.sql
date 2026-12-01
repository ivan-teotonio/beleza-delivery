-- ============================================================
-- 20261109000100 - Adicionar rua e numero na tabela profissional
-- ============================================================
set search_path to public, extensions;

-- Adicionar campos de endereço detalhado na tabela profissional
alter table public.profissional
  add column if not exists rua text,
  add column if not exists numero text;

-- Comentários para documentação
comment on column public.profissional.rua is 'Rua do endereço de referência do profissional';
comment on column public.profissional.numero is 'Número do endereço de referência do profissional';

-- Registrar log de auditoria da migração
insert into public.log_auditoria (ator_usuario_id, acao, entidade, entidade_id, detalhe_json)
values (
  null,
  'migracao_adicionar_rua_numero_profissional',
  'profissional',
  null,
  jsonb_build_object('acao', 'add_columns', 'colunas', ['rua', 'numero'])
);

-- ============================================================
-- Fim do script
-- ============================================================
