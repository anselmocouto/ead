-- Quem edita a disciplina pode excluir um rascunho que nunca foi ao ar (criado por engano, por exemplo).
-- Episódio que já foi publicado não se exclui por aqui: o administrador o arquiva, e o histórico fica.
create policy "episódios: editores removem rascunho nunca publicado" on public.episodios
  for delete using (public.pode_editar(disciplina_id) and status = 'rascunho' and publicado_em is null);
