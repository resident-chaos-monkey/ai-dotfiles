import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

const KEY = 'DOTFILES_PROFILE';
// Any line that tries to set the key, including shell forms such as `export` or spaces around `=`.
const ATTEMPT = /^(?:export\s+)?DOTFILES_PROFILE\s*=/;
// Profiles are bare names; shell syntax such as quotes is rejected rather than guessed at.
const ASSIGNMENT = /^DOTFILES_PROFILE=([A-Za-z0-9_-]*)$/;

/** Reads DOTFILES_PROFILE from `<configRoot>/.env`. The last assignment wins; empty means unset. */
function readProfileFromEnvFile(configRoot: string): string | undefined {
  const path = join(configRoot, '.env');
  if (!existsSync(path)) return undefined;

  let profile: string | undefined;
  for (const [index, raw] of readFileSync(path, 'utf-8').split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!ATTEMPT.test(line)) continue;
    const match = ASSIGNMENT.exec(line);
    if (!match) {
      throw new Error(
        `${path}:${index + 1}: write ${KEY}=<name> with a bare name such as personal, got: ${line}`,
      );
    }
    profile = match[1] || undefined;
  }
  return profile;
}

/** The active machine profile: an exported DOTFILES_PROFILE wins over the repo's .env file. */
export function resolveProfile(
  configRoot: string,
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  return env[KEY] || readProfileFromEnvFile(configRoot);
}
