/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_CONTENT_SOURCE?: 'local' | 'neon';
  /** endereço do projeto no Neon, no formato https://ep-xxx.../nome-do-banco */
  readonly VITE_NEON_URL: string;
}
