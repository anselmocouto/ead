// Valida todo o conteúdo antes do deploy: npm run check
import fs from 'node:fs';
import path from 'node:path';
import { cursoSchema, disciplinaSchema, episodioSchema, personagemSchema } from '../src/domain/schema';

const raiz = path.join(import.meta.dirname, '..', 'src', 'content');
const erros: string[] = [];
const ler = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

const personagens = new Set<string>();
for (const [i, p] of (ler(path.join(raiz, 'personagens.json')) as unknown[]).entries()) {
  const r = personagemSchema.safeParse(p);
  if (!r.success) r.error.issues.forEach(e => erros.push(`personagens.json [${i}] ${e.path.join('.')}: ${e.message}`));
  else personagens.add(r.data.id);
}

const cursos = new Set<string>();
{
  const r = cursoSchema.array().safeParse(ler(path.join(raiz, 'cursos.json')));
  if (!r.success) r.error.issues.forEach(e => erros.push(`cursos.json ${e.path.join('.')}: ${e.message}`));
  else r.data.forEach(c => cursos.add(c.slug));
}

let total = 0;
for (const slug of fs.readdirSync(path.join(raiz, 'disciplinas'))) {
  const dir = path.join(raiz, 'disciplinas', slug);
  const d = disciplinaSchema.safeParse(ler(path.join(dir, 'disciplina.json')));
  if (!d.success) d.error.issues.forEach(e => erros.push(`${slug}/disciplina.json ${e.path.join('.')}: ${e.message}`));
  else {
    if (!personagens.has(d.data.apresentador)) erros.push(`${slug}/disciplina.json: apresentador "${d.data.apresentador}" não existe em personagens.json`);
    if (!cursos.has(d.data.curso)) erros.push(`${slug}/disciplina.json: curso "${d.data.curso}" não existe em cursos.json`);
  }

  for (const arq of fs.readdirSync(path.join(dir, 'episodios')).filter(f => f.endsWith('.json'))) {
    const onde = `${slug}/${arq}`;
    const r = episodioSchema.safeParse(ler(path.join(dir, 'episodios', arq)));
    total++;
    if (!r.success) { r.error.issues.forEach(e => erros.push(`${onde} ${e.path.join('.')}: ${e.message}`)); continue; }
    const ep = r.data;
    ep.elenco.forEach(e => { if (!personagens.has(e.personagem)) erros.push(`${onde} elenco: personagem "${e.personagem}" não existe`); });
    ep.cenas.forEach((c, ci) => c.falas.forEach((f, fi) => {
      if (!personagens.has(f.personagem)) erros.push(`${onde} cena ${ci + 1} "${c.titulo}", fala ${fi + 1}: personagem "${f.personagem}" não existe`);
    }));
  }
}

if (erros.length) {
  console.error(`✗ ${erros.length} problema(s) no conteúdo:\n` + erros.map(e => '  • ' + e).join('\n'));
  process.exit(1);
}
console.log(`✓ Conteúdo válido: ${total} episódios, ${personagens.size} personagens.`);
