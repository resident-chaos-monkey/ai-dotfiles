import { execFile } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve, sep } from 'path';
import { promisify } from 'util';
import { pickEnv, readSettings } from './env-settings.js';
import type { SkillFile } from './skill-audit.js';

const SETTING_PREFIX = 'SKILL_SCANNER_LLM_';
/** All the scanner gets from the shell, so other secrets in the environment do not reach it. */
const PASSED_ON = ['PATH', 'HOME', 'TMPDIR', 'LANG', 'HTTPS_PROXY', 'NO_PROXY', 'SSL_CERT_FILE'];
const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO', 'SAFE'];
const REPORTED = new Set(['CRITICAL', 'HIGH', 'MEDIUM']);
const TIMEOUT_MS = 5 * 60_000;

export interface ScanFinding {
  severity: string;
  title: string;
  path: string;
}

/** `off` means the user has not set the scan up. `missing` means it is set up and did not finish, which is never a clean scan. */
export type ScanResult =
  | { status: 'done'; findings: ScanFinding[]; minor: number }
  | { status: 'missing'; reason: string }
  | { status: 'off' };

export type ScanSkill = (skill: string, files: SkillFile[], workDir: string) => Promise<ScanResult>;

export interface ScannerOptions {
  /** The scanner as `package==version`. */
  scannerPackage: string;
  /** Ignore packages published after this date, so its dependencies are fixed too. */
  packagesBefore: string;
  configRoot: string;
  env?: NodeJS.ProcessEnv;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function parseScanReport(report: unknown): ScanResult {
  if (!isRecord(report) || !Array.isArray(report.findings) || !Array.isArray(report.analyzers_used)) {
    return { status: 'missing', reason: 'the scanner report has an unknown format' };
  }
  const findings: ScanFinding[] = [];
  let minor = 0;
  for (const finding of report.findings) {
    if (!isRecord(finding) || typeof finding.severity !== 'string' || !SEVERITIES.includes(finding.severity)) {
      return { status: 'missing', reason: 'the scanner report has a finding with an unknown format' };
    }
    // The scanner exits 0 and reports the skill as safe when its AI model could not be reached.
    if (typeof finding.rule_id === 'string' && finding.rule_id.endsWith('_FAILED')) {
      return { status: 'missing', reason: String(finding.description ?? finding.rule_id) };
    }
    if (REPORTED.has(finding.severity)) {
      findings.push({
        severity: finding.severity,
        title: String(finding.title ?? finding.rule_id ?? 'untitled finding'),
        path: typeof finding.file_path === 'string' ? finding.file_path : 'SKILL.md',
      });
    } else {
      minor += 1;
    }
  }
  if (!report.analyzers_used.includes('llm_analyzer')) {
    return { status: 'missing', reason: 'the AI model did not run' };
  }
  return { status: 'done', findings, minor };
}

/** Writes the files without execute permission, and refuses a path that leaves `folder`. */
export function writeSkillFiles(folder: string, files: SkillFile[]): void {
  mkdirSync(folder, { recursive: true });
  for (const { path, content } of files) {
    const target = resolve(folder, path);
    if (!target.startsWith(`${resolve(folder)}${sep}`)) throw new Error(`${path} points outside the skill folder`);
    mkdirSync(dirname(target), { recursive: true });
    // `wx` fails when two names differ only by case, where macOS would keep just one of them.
    writeFileSync(target, content, { mode: 0o600, flag: 'wx' });
  }
}

/** Scans with Cisco's skill-scanner through uvx, in a folder of its own. */
export function ciscoScanner(options: ScannerOptions): ScanSkill {
  const env = options.env ?? process.env;
  const settings = readSettings(options.configRoot, SETTING_PREFIX, env);
  return async (skill, files, workDir) => {
    if (!settings.SKILL_SCANNER_LLM_API_KEY && !settings.SKILL_SCANNER_LLM_MODEL) return { status: 'off' };
    const scanDir = mkdtempSync(join(workDir, 'scan-'));
    const folder = join(scanDir, 'input', skill);
    const reportPath = join(scanDir, 'report.json');
    // The scanner can load a .env from its working folder, so that folder stays empty.
    const cwd = join(scanDir, 'cwd');
    mkdirSync(cwd);
    try {
      writeSkillFiles(folder, files);
      await promisify(execFile)(
        'uvx',
        [
          '--no-build', '--exclude-newer', options.packagesBefore, '--from', options.scannerPackage,
          'skill-scanner', 'scan', folder, '--use-llm', '--use-osv', '--policy', 'balanced',
          '--format', 'json', '--output-json', reportPath,
        ],
        {
          cwd,
          env: { ...pickEnv(env, PASSED_ON), ...settings, UV_PYTHON_DOWNLOADS: 'never' },
          timeout: TIMEOUT_MS,
          maxBuffer: 64 * 1024 * 1024,
        },
      );
      return parseScanReport(JSON.parse(readFileSync(reportPath, 'utf-8')));
    } catch (err) {
      const stderr = isRecord(err) && typeof err.stderr === 'string' ? err.stderr.trim().split('\n').at(-1) : '';
      return { status: 'missing', reason: stderr || (err instanceof Error ? err.message : String(err)) };
    }
  };
}
