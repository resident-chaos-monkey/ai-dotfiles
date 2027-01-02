/** skills.sh audits, keyed by the names its API uses. */
const SCANNERS: Record<string, string> = { ath: 'Gen', socket: 'Socket', snyk: 'Snyk' };
const API = 'https://add-skill.vercel.sh/audit';
const TIMEOUT_MS = 10_000;

export interface Verdict {
  scanner: string;
  risk: string;
  analysedAt: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function parseVerdicts(body: unknown, skill: string): Verdict[] {
  const audits = isRecord(body) ? body[skill] : undefined;
  if (!isRecord(audits)) return [];
  return Object.entries(SCANNERS).flatMap(([key, scanner]) => {
    const audit = audits[key];
    if (!isRecord(audit) || typeof audit.risk !== 'string') return [];
    const analysedAt = typeof audit.analyzedAt === 'string' ? audit.analyzedAt.slice(0, 10) : 'unknown date';
    return [{ scanner, risk: audit.risk, analysedAt }];
  });
}

export const isClear = (verdict: Verdict): boolean => verdict.risk === 'safe' || verdict.risk === 'low';

async function requestVerdicts(source: string, skill: string): Promise<Verdict[]> {
  const query = new URLSearchParams({ source, skills: skill });
  const response = await fetch(`${API}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`skills.sh audit lookup returned HTTP ${response.status}`);
  return parseVerdicts(await response.json(), skill);
}

/** Looks up public audits. They cover the version skills.sh last scanned, which may not be this commit. */
export async function fetchVerdicts(source: string, skill: string): Promise<Verdict[]> {
  const verdicts = await requestVerdicts(source, skill);
  // The API can answer with an empty result the first time it is asked about a skill, then with the audits.
  return verdicts.length ? verdicts : requestVerdicts(source, skill);
}
