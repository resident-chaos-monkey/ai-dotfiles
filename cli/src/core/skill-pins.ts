export interface SkillPin {
  /** GitHub `owner/repo`. */
  source: string;
  skill: string;
  /** The approved commit. Undefined until `make update-skills` approves one. */
  commit?: string;
}

// Names start with a letter or digit, so none can be read as an option by git or npx.
const PIN = /^([A-Za-z0-9][\w.-]*\/[A-Za-z0-9][\w.-]*)@([A-Za-z0-9][\w.-]*)(?:\s+([0-9a-f]{40}))?$/;

const isEntry = (line: string): boolean => line.trim() !== '' && !line.trim().startsWith('#');

function parseLine(raw: string, lineNumber: number): SkillPin {
  const match = PIN.exec(raw.trim());
  if (!match) {
    throw new Error(
      `npx-skills.txt:${lineNumber}: expected "owner/repo@skill" or "owner/repo@skill <40-character commit>", got: ${raw.trim()}`,
    );
  }
  return { source: match[1], skill: match[2], commit: match[3] };
}

export function parsePins(text: string): SkillPin[] {
  const pins: SkillPin[] = [];
  const seen = new Set<string>();
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    if (!isEntry(raw)) continue;
    const pin = parseLine(raw, index + 1);
    // Every skill installs to ~/.agents/skills/<name>, so a second one would replace the first.
    if (seen.has(pin.skill)) throw new Error(`npx-skills.txt:${index + 1}: "${pin.skill}" is listed twice`);
    seen.add(pin.skill);
    pins.push(pin);
  }
  return pins;
}

/** The file text with new commits for the named skills. Comments and order are kept. */
export function withCommits(text: string, commits: ReadonlyMap<string, string>): string {
  return text
    .split('\n')
    .map((raw, index) => {
      if (!isEntry(raw)) return raw;
      const pin = parseLine(raw, index + 1);
      const commit = commits.get(pin.skill);
      return commit ? `${pin.source}@${pin.skill} ${commit}` : raw;
    })
    .join('\n');
}
