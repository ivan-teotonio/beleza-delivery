-- ============================================================
-- 20261124130000 - Remoção do mecanismo antigo de código de acesso (T714)
-- ============================================================
-- Remove a tabela public.codigo_acesso, a função de limpeza
-- public.limpar_codigos_acesso_expirados() e o job pg_cron
-- 'limpar-codigos-acesso' do mecanismo antigo (código com validade
-- de 1 ano). O OTP nativo (Supabase Auth) passa a ser a única
-- forma de autenticação. A migration histórica
-- 20261119120000_codigo_acesso.sql permanece no histórico.

do $$
begin
  perform cron.unschedule('limpar-codigos-acesso');
exception when others then
  raise notice 'Não foi possível remover o job cron limpar-codigos-acesso: %', sqlerrm;
end;
$$;

drop function if exists public.limpar_codigos_acesso_expirados();

drop table if exists public.codigo_acesso;
