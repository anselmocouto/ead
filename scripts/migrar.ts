// Aplica no banco as migrações de db/migrations que ainda não foram aplicadas.
// Uso: npm run migrar (lê DATABASE_URL do .env). Cada arquivo roda numa transação.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) { console.error('Defina DATABASE_URL com a connection string do Neon.'); process.exit(1); }
const dir = path.join(import.meta.dirname, '..', 'db', 'migrations');

const db = new pg.Client({ connectionString: url });
await db.connect();
let atual = '';
try {
  await db.query('create table if not exists public._migracoes (nome text primary key, aplicada_em timestamptz not null default now())');
  await db.query('alter table public._migracoes enable row level security');   // sem política: invisível pela Data API
  // bancos criados antes deste controle já têm o esquema inicial
  await db.query(`insert into public._migracoes (nome)
    select '0001_schema_inicial.sql' where exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'perfis')
    on conflict do nothing`);
  const feitas = new Set((await db.query('select nome from public._migracoes')).rows.map(r => r.nome as string));

  const pendentes = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort().filter(f => !feitas.has(f));
  if (pendentes.length === 0) console.log('Nada a aplicar: o banco está em dia.');
  for (atual of pendentes) {
    await db.query('begin');
    await db.query(fs.readFileSync(path.join(dir, atual), 'utf8'));
    await db.query('insert into public._migracoes (nome) values ($1)', [atual]);
    await db.query('commit');
    console.log(`✓ ${atual}`);
  }
  if (pendentes.length) {
    console.log('\nAgora atualize o cache da Data API: console do Neon › Data API › "Refresh schema cache".');
    console.log('Sem isso, o app não enxerga tabelas e funções novas.');
  }
} catch (e) {
  await db.query('rollback').catch(() => {});
  console.error(`✗ ${atual || 'preparação'} não foi aplicada:`, e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await db.end();
}
