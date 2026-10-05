import type { DisciplinaComEpisodios } from '../domain/types';
import { link } from '../lib/router';
import { useProgresso } from '../lib/progress';
import { useConta } from '../lib/conta';

export function Repositorios({ disciplinas, atual }: { disciplinas: DisciplinaComEpisodios[]; atual?: string }) {
  const { feito } = useProgresso();
  const { conta, disponivel } = useConta();
  return (
    <>
      <div className="lat-titulo">REPOSITÓRIOS</div>
      <ul className="lat-lista">
        {disciplinas.map(d => {
          const n = d.episodios.filter(e => feito(d.slug, e.numero)).length;
          return (
            <li key={d.slug}>
              <a href={link.disciplina(d.slug)} className={d.slug === atual ? 'atual' : ''} style={{ ['--trilha' as string]: d.cor }}>
                <span className="mono cor-trilha">{d.slug}</span>
                <span className="mut">{n}/{d.episodios.length}</span>
              </a>
            </li>
          );
        })}
      </ul>
      <div className="lat-titulo lat-secao">VOCÊ</div>
      <ul className="lat-lista">
        <li><a href={link.mapa()}>Mapa de progresso</a></li>
        <li><a href={link.progresso()}>Meu progresso</a></li>
        {disponivel && <li><a href={link.conta()}>{conta ? 'Minha conta' : 'Entrar ou criar conta'}</a></li>}
        <li><a href={link.verificar()}>Conferir certificado</a></li>
        <li><a href={link.editor()}>Editor (professores)</a></li>
      </ul>
      {disponivel && (conta ? (
        <p className="lat-aviso ok">Você está com a conta aberta: os episódios que concluir contam para o certificado.</p>
      ) : (
        <p className="lat-aviso">
          <b>Quer o certificado?</b> Cadastre-se antes de assistir. Só valem os episódios concluídos com a conta aberta: quem assiste sem cadastro não tem direito ao certificado, nem se cadastrando depois.
          {' '}<a href={link.conta()}>Criar conta</a>
        </p>
      ))}
    </>
  );
}
