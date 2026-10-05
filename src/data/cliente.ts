import { createClient } from '@neondatabase/neon-js';

/**
 * O cliente espera o endereço-base do projeto (https://ep-xxx.../banco) e deriva dele os da
 * Data API e do login. Aceita também o endereço da Data API ou do Auth, como o console mostra.
 */
export function enderecoBase(url: string): string {
  const u = new URL(url);
  u.hostname = u.hostname.replace(/\.(apirest|neonauth)\./, '.');
  u.pathname = u.pathname.replace(/\/(rest\/v1|auth)\/?$/, '');
  return u.toString().replace(/\/$/, '');
}

type Cliente = ReturnType<typeof criar>;
// allowAnonymous: o visitante sem login recebe um token anônimo e lê o que é público
const criar = () => createClient(enderecoBase(import.meta.env.VITE_NEON_URL), { auth: { allowAnonymous: true } });
let cliente: Cliente | undefined;

/** Um único cliente do Neon (login + Data API) para o app e o editor: a sessão mora nele. */
export function banco(): Cliente {
  return cliente ??= criar();
}
