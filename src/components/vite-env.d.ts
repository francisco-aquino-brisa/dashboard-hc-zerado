/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  // Se você criar outras variáveis no arquivo .env no futuro, é só adicionar aqui!
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}