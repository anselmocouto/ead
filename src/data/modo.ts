/** `neon` lê e grava no banco; qualquer outro valor usa os JSON do repositório e o navegador. */
export const usaBanco = () => import.meta.env.VITE_CONTENT_SOURCE === 'neon';
