import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { parseEnv } from 'util';

/** Settings that start with `prefix` and have a value: an exported variable wins over the repo's .env file. */
export function readSettings(
  configRoot: string,
  prefix: string,
  env: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const path = join(configRoot, '.env');
  const fromFile = existsSync(path) ? parseEnv(readFileSync(path, 'utf-8')) : {};
  return Object.fromEntries(
    Object.entries({ ...fromFile, ...env }).filter(
      (entry): entry is [string, string] => entry[0].startsWith(prefix) && Boolean(entry[1]),
    ),
  );
}

/** The named variables that are set, so a child process does not get every secret in the shell. */
export function pickEnv(env: NodeJS.ProcessEnv, names: string[]): Record<string, string> {
  return Object.fromEntries(names.flatMap((name) => (env[name] ? [[name, env[name]]] : [])));
}
