// Cache de token OAuth U2M (login por navegador) do Databricks — SÓ DEV LOCAL.
//
// O @databricks/sql só traz persistência em memória, então a aba do navegador
// reabriria a cada processo. Aqui guardamos o token (access + refresh) num arquivo
// gitignored (.databricks-oauth-cache.json na raiz do projeto) para reusar entre
// execuções — o navegador só reabre quando o refresh token finalmente expira.
//
// PRODUÇÃO não usa isto: no Databricks Apps a auth é M2M (service principal)
// injetada pelo runtime; este arquivo nunca é tocado.

import { readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
// Deep import do driver (sem tipos publicados).
// @ts-ignore
import OAuthTokenMod from '@databricks/sql/dist/connection/auth/DatabricksOAuth/OAuthToken.js';

const OAuthToken: any = (OAuthTokenMod as any)?.default ?? OAuthTokenMod;

const CACHE_FILE = join(process.cwd(), '.databricks-oauth-cache.json');

function readAll(): Record<string, any> {
  try {
    return JSON.parse(readFileSync(CACHE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export class FilePersistence {
  async persist(host: string, token: any) {
    const all = readAll();
    all[host] = {
      accessToken: token.accessToken,
      refreshToken: token.refreshToken,
      scopes: token.scopes,
    };
    writeFileSync(CACHE_FILE, JSON.stringify(all), { mode: 0o600 });
    try {
      chmodSync(CACHE_FILE, 0o600);
    } catch {
      /* best effort */
    }
  }

  async read(host: string) {
    const entry = readAll()[host];
    if (!entry?.accessToken) return undefined;
    return new OAuthToken(entry.accessToken, entry.refreshToken, entry.scopes);
  }
}
