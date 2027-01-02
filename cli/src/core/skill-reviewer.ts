import { execFile } from 'child_process';
import { mkdtempSync, readFileSync } from 'fs';
import { join } from 'path';
import { promisify } from 'util';
import { pickEnv, readSettings } from './env-settings.js';
import { parseFrontmatter } from './frontmatter.js';
import { isText, printable } from './skill-audit.js';
import type { SkillFile } from './skill-audit.js';

/** Claude Code needs these to start and find its login. ANTHROPIC_API_KEY is left out, so it uses that login. */
const PASSED_ON = [
  'PATH', 'HOME', 'USER', 'LOGNAME', 'TMPDIR', 'LANG', 'HTTPS_PROXY', 'NO_PROXY', 'SSL_CERT_FILE',
  'NODE_EXTRA_CA_CERTS', 'CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN',
];
// Starts with a letter, so it cannot be read as an option.
const MODEL = /^[a-z][\w.-]*$/i;
const RISKS = ['low', 'medium', 'high'] as const;
const TIMEOUT_MS = 3 * 60_000;

const TEXT = { type: 'string' };
const ANSWER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['risk', 'summary', 'concerns'],
  properties: {
    risk: { enum: RISKS },
    summary: TEXT,
    concerns: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['reason', 'path', 'quote'],
        properties: { reason: TEXT, path: TEXT, quote: TEXT },
      },
    },
  },
};

export interface Concern {
  reason: string;
  path: string;
  quote: string;
}

/** `off` means the user has not turned the review on. `missing` means it is on and did not finish. */
export type ReviewResult =
  | { status: 'done'; risk: (typeof RISKS)[number]; summary: string; concerns: Concern[] }
  | { status: 'missing'; reason: string }
  | { status: 'off' };

export type ReviewSkill = (skill: string, files: SkillFile[], diff: string, workDir: string) => Promise<ReviewResult>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isConcern = (value: unknown): value is Concern =>
  isRecord(value) && [value.reason, value.path, value.quote].every((field) => typeof field === 'string');

/** Reads the JSON that `claude -p --output-format json` prints. */
export function parseReview(output: string): ReviewResult {
  let body: unknown;
  try {
    body = JSON.parse(output);
  } catch {
    return { status: 'missing', reason: 'Claude did not return JSON' };
  }
  if (!isRecord(body)) return { status: 'missing', reason: 'Claude returned an unknown format' };
  if (body.is_error !== false) {
    return { status: 'missing', reason: String(body.result ?? body.subtype ?? 'Claude reported an error') };
  }
  const answer = body.structured_output;
  const risk = isRecord(answer) ? RISKS.find((name) => name === answer.risk) : undefined;
  if (
    !isRecord(answer) ||
    !risk ||
    typeof answer.summary !== 'string' ||
    !Array.isArray(answer.concerns) ||
    !answer.concerns.every(isConcern)
  ) {
    return { status: 'missing', reason: 'Claude returned an unknown format' };
  }
  return { status: 'done', risk, summary: answer.summary, concerns: answer.concerns };
}

function reviewInput(skill: string, files: SkillFile[], diff: string): string {
  return JSON.stringify({
    name: skill,
    files: files.map(({ path, content }) => ({
      path,
      content: isText(content) ? printable(content.toString('utf-8')) : `(binary, ${content.length} bytes)`,
    })),
    diff: printable(diff),
  });
}

/** Asks Claude Code to judge a skill. It gets the text and nothing else: no tools, MCP servers, hooks or settings. */
export function claudeReviewer(configRoot: string, env: NodeJS.ProcessEnv = process.env): ReviewSkill {
  const model = readSettings(configRoot, 'SKILL_REVIEW_', env).SKILL_REVIEW_MODEL;
  return async (skill, files, diff, workDir) => {
    if (!model) return { status: 'off' };
    if (!MODEL.test(model)) return { status: 'missing', reason: `SKILL_REVIEW_MODEL is not a model name: ${model}` };
    const prompt = readFileSync(join(configRoot, 'agent', 'skills', 'skill-review', 'SKILL.md'), 'utf-8');
    const running = promisify(execFile)(
      'claude',
      [
        '-p', '--model', model, '--tools', '', '--strict-mcp-config', '--setting-sources', '',
        '--disable-slash-commands', '--no-session-persistence',
        '--system-prompt', parseFrontmatter(prompt).body,
        '--json-schema', JSON.stringify(ANSWER_SCHEMA), '--output-format', 'json',
      ],
      {
        // An empty folder, so no project instructions are loaded.
        cwd: mkdtempSync(join(workDir, 'review-')),
        env: pickEnv(env, PASSED_ON),
        timeout: TIMEOUT_MS,
        maxBuffer: 16 * 1024 * 1024,
      },
    );
    // When Claude cannot start, writing fails too. `running` rejects with the reason.
    running.child.stdin?.on('error', () => undefined);
    running.child.stdin?.end(reviewInput(skill, files, diff));
    try {
      return parseReview((await running).stdout);
    } catch (err) {
      // A failed run, such as one with no login, still prints its reason as JSON.
      const stdout = isRecord(err) && typeof err.stdout === 'string' ? err.stdout : '';
      if (stdout.trim()) {
        const review = parseReview(stdout);
        if (review.status === 'missing') return review;
      }
      const stderr = isRecord(err) && typeof err.stderr === 'string' ? err.stderr.trim().split('\n').at(-1) : '';
      const failed = isRecord(err) && typeof err.code === 'string' ? `could not run claude (${err.code})` : 'claude failed';
      return { status: 'missing', reason: stderr || failed };
    }
  };
}
