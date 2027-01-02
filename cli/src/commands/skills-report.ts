import { styleText } from 'util';
import { printable } from '../core/skill-audit.js';
import type { Finding } from '../core/skill-audit.js';
import type { ReviewResult } from '../core/skill-reviewer.js';
import type { ScanResult } from '../core/skill-scanner.js';
import { isClear } from '../core/skill-verdicts.js';
import { noAiCheck, reviewReasons } from './skills.js';
import type { Candidate, InstallResult, SkillsReport } from './skills.js';

const MAX_WIDTH = 100;
const RULE_LABELS: Record<Finding['rule'], string> = {
  'hidden-characters': 'Hidden characters, which can hide instructions from you',
  'runs-on-load': 'Takes effect as soon as the skill loads',
  binary: 'Files you cannot read',
  script: 'New or changed scripts',
  'package-manifest': 'Dependencies or plugin settings, which can pull in more code',
  'install-command': 'Mentions commands that download or install software',
  domain: 'New web addresses',
};

type Style = Parameters<typeof styleText>[0];

/** Some terminals report a width of 0, which means unknown. */
const terminalWidth = (): number => Math.min(process.stdout.columns || MAX_WIDTH, MAX_WIDTH);

/** Cleans, wraps and then colours text. Skill text must reach the terminal only through here, in that order. */
function paragraph(text: string, { indent = 0, hang = 0, style }: { indent?: number; hang?: number; style?: Style } = {}): string {
  const lines: string[] = [];
  let line = ' '.repeat(indent);
  let empty = true;
  for (const word of printable(text).split(/\s+/).filter(Boolean)) {
    if (!empty && line.length + 1 + word.length > terminalWidth()) {
      lines.push(line);
      line = ' '.repeat(indent + hang);
      empty = true;
    }
    line += empty ? word : ` ${word}`;
    empty = false;
  }
  lines.push(line);
  return lines.map((each) => (style ? styleText(style, each) : each)).join('\n');
}

const heading = (text: string): string => paragraph(text, { style: 'bold' });
const bullet = (text: string, style?: Style): string => paragraph(`• ${text}`, { indent: 2, hang: 2, style });
const shorten = (text: string, length: number): string => (text.length > length ? `${text.slice(0, length)}…` : text);

function formatVerdicts({ verdicts, verdictError }: Candidate): string {
  const clear = verdicts.length > 0 && verdicts.every(isClear);
  const results = verdicts.map(({ scanner, risk, analysedAt }) => `${scanner} ${risk} (${analysedAt})`).join(', ');
  const text = verdictError ? `lookup failed (${verdictError})` : results || 'no result';
  return bullet(`skills.sh: ${text}`, clear ? undefined : 'yellow');
}

function formatScan(scan: ScanResult): string[] {
  if (scan.status === 'off') return [bullet('Cisco scan: off')];
  if (scan.status === 'missing') return [bullet(`Cisco scan: NOT SCANNED (${shorten(scan.reason, 300)})`, 'yellow')];
  const minor = scan.minor ? `, ${scan.minor} minor` : '';
  return [
    bullet(`Cisco scan: ${scan.findings.length || 'no'} finding(s) at medium or above${minor}`, scan.findings.length ? 'yellow' : undefined),
    ...scan.findings.map(({ severity, title, path }) =>
      paragraph(`${severity.toLowerCase()}: ${shorten(title, 200)} (${path})`, { indent: 4, hang: 2 }),
    ),
  ];
}

function formatReview(review: ReviewResult): string[] {
  if (review.status === 'off') return [bullet('Claude review: off')];
  if (review.status === 'missing') return [bullet(`Claude review: NOT REVIEWED (${shorten(review.reason, 300)})`, 'yellow')];
  return [
    bullet(`Claude review: ${review.risk} risk. ${review.summary}`, review.risk === 'low' ? undefined : 'yellow'),
    ...review.concerns.flatMap(({ reason, path, quote }) => [
      paragraph(`Concern: ${reason} (${path})`, { indent: 4, hang: 2, style: 'yellow' }),
      paragraph(`"${shorten(quote, 300)}"`, { indent: 6, style: 'dim' }),
    ]),
  ];
}

function formatFindings(findings: Finding[]): string[] {
  const rules = [...new Set(findings.map(({ rule }) => rule))];
  return rules.flatMap((rule) => {
    const matches = findings.filter((finding) => finding.rule === rule);
    return [
      paragraph(`${RULE_LABELS[rule]} (${matches.length})`, { indent: 2 }),
      ...matches.map(({ detail, path }) =>
        paragraph(`${path}: ${shorten(detail, 200)}`, { indent: 4, hang: 2, style: 'dim' }),
      ),
    ];
  });
}

/** One candidate for the terminal: what to look at first, then the checks, then the lines they refer to. */
export function formatCandidate(candidate: Candidate, position?: { index: number; total: number }): string {
  const { pin, version, findings } = candidate;
  const change = pin.commit ? `update ${pin.commit.slice(0, 8)} → ${version.commit.slice(0, 8)}` : 'new, never approved';
  const reasons = reviewReasons(candidate);
  return [
    styleText('dim', '─'.repeat(Math.min(terminalWidth(), 60))),
    heading(`${position ? `${position.index} of ${position.total}: ` : ''}${pin.skill}`),
    paragraph(`${pin.source}, ${change}`, { style: 'dim' }),
    '',
    ...(reasons.length
      ? [paragraph('⚠️  Look closer before you install', { style: ['bold', 'yellow'] }), ...reasons.map((reason) => bullet(reason))]
      : [paragraph('✅ Every check is clear', { style: ['bold', 'green'] })]),
    '',
    heading('Checks'),
    ...(noAiCheck(candidate)
      ? [bullet('AI checks: NONE RAN', 'yellow')]
      : [...formatReview(candidate.review), ...formatScan(candidate.scan)]),
    formatVerdicts(candidate),
    ...(findings.length ? ['', heading('New in its files'), ...formatFindings(findings)] : []),
  ].join('\n');
}

/** A diff with added and removed lines coloured. */
export function formatDiff(diff: string): string {
  return printable(diff)
    .split('\n')
    .map((line) => {
      if (line.startsWith('+')) return styleText('green', line);
      return line.startsWith('-') ? styleText('red', line) : line;
    })
    .join('\n');
}

function section(title: string, style: Style, items: string[]): string[] {
  return items.length ? [[paragraph(title, { style }), ...items.map((item) => bullet(item))].join('\n')] : [];
}

/** Empty when there is nothing to report. */
export function formatProblems({ errors, warnings }: Pick<SkillsReport, 'errors' | 'warnings'>): string {
  return [
    ...section('❌ Could not be checked', ['bold', 'red'], errors),
    ...section('⚠️  Warnings', ['bold', 'yellow'], warnings),
  ].join('\n\n');
}

export const formatTotals = ({ candidates, current, errors }: SkillsReport): string =>
  heading(`${candidates.length} to review, ${current.length} up to date, ${errors.length} failed`);

export function formatInstallResult({ installed, errors }: InstallResult): string {
  return [
    ...section('✅ Installed and checked', ['bold', 'green'], installed),
    ...section('❌ Problems', ['bold', 'red'], errors),
  ].join('\n\n');
}
