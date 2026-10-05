// Importa o conteúdo de src/content para o banco (publicado).
// Uso: npm run seed            (lê DATABASE_URL do .env)
//      npm run seed -- --forcar  também sobrescreve episódios já alterados pelo editor
//
// Conecta direto ao Postgres como dono do banco: não passa pela Data API nem pelo RLS.
// O que é preenchido pelo editor fica como está: dados do curso, carga horária e professor
// responsável nunca são apagados, e episódios editados no banco só são trocados com --forcar.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { cursoSchema, disciplinaSchema, episodioSchema, personagemSchema } from '../src/domain/schema';

const url = process.env.DATABASE_URL;
if (!url) { console.error('Defina DATABASE_URL com a connection string do Neon.'); process.exit(1); }
const forcar = process.argv.includes('--forcar');
const raiz = path.join(import.meta.dirname, '..', 'src', 'content');
const ler = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  await db.query('begin');

  for (const p of personagemSchema.array().parse(ler(path.join(raiz, 'personagens.json')))) {
    await db.query(
      `insert into public.personagens (id, nome, papel, aparencia) values ($1, $2, $3, $4)
       on conflict (id) do update set nome = excluded.nome, papel = excluded.papel, aparencia = excluded.aparencia`,
      [p.id, p.nome, p.papel, JSON.stringify(p.aparencia)]);
  }

  // curso que já existe no banco não é tocado: os dados dele são mantidos pelo editor
  for (const c of cursoSchema.array().parse(ler(path.join(raiz, 'cursos.json')))) {
    await db.query(
      `insert into public.cursos (slug, instituicao, curso, cidade, assinatura, ordem) values ($1, $2, $3, $4, $5, $6)
       on conflict (slug) do nothing`,
      [c.slug, c.instituicao, c.curso, c.cidade ?? null, c.assinatura ? JSON.stringify(c.assinatura) : null, c.ordem ?? 0]);
  }

  let pulados = 0;
  for (const slug of fs.readdirSync(path.join(raiz, 'disciplinas'))) {
    const dir = path.join(raiz, 'disciplinas', slug);
    const d = disciplinaSchema.parse(ler(path.join(dir, 'disciplina.json')));
    const { rows: [curso] } = await db.query('select id from public.cursos where slug = $1', [d.curso]);
    if (!curso) throw new Error(`${slug}: o curso "${d.curso}" não existe em cursos.json nem no banco.`);
    // no banco o professor é um vínculo (responsavel_id), definido pelo administrador no editor
    const { rows: [disc] } = await db.query(
      `insert into public.disciplinas (slug, curso_id, nome, descricao, apresentador, cor, tags, caso, ordem, carga_horaria, publicada)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)
       on conflict (slug) do update set curso_id = excluded.curso_id, nome = excluded.nome, descricao = excluded.descricao,
         apresentador = excluded.apresentador, cor = excluded.cor, tags = excluded.tags, caso = excluded.caso, ordem = excluded.ordem,
         carga_horaria = coalesce(excluded.carga_horaria, public.disciplinas.carga_horaria)
       returning id`,
      [d.slug, curso.id, d.nome, d.descricao, d.apresentador, d.cor, d.tags, JSON.stringify(d.caso), d.ordem, d.cargaHoraria ?? null]);

    const arquivos = fs.readdirSync(path.join(dir, 'episodios')).filter(f => f.endsWith('.json'));
    let gravados = 0;
    for (const arq of arquivos) {
      const ep = episodioSchema.parse(ler(path.join(dir, 'episodios', arq)));
      // atualizado_por só é preenchido quando alguém salva pelo editor
      const r = await db.query(
        `insert into public.episodios (disciplina_id, numero, status, conteudo) values ($1, $2, 'publicado', $3)
         on conflict (disciplina_id, numero) do update set status = 'publicado', conteudo = excluded.conteudo
         where $4 or public.episodios.atualizado_por is null`,
        [disc.id, ep.numero, JSON.stringify(ep), forcar]);
      if (r.rowCount) gravados++; else pulados++;
    }
    console.log(`✓ ${d.nome}: ${gravados} de ${arquivos.length} episódios`);
  }

  await db.query('commit');
  if (pulados) console.log(`\n${pulados} episódio(s) não foram trocados porque já foram alterados pelo editor. Use "npm run seed -- --forcar" para sobrescrever.`);
} catch (e) {
  await db.query('rollback');
  console.error('✗ Nada foi gravado:', e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await db.end();
}
