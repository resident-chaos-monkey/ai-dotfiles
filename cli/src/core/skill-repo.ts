import { execFileSync } from 'child_process';
import { mkdtempSync } from 'fs';
import { join, posix } from 'path';
import type { SkillFile } from './skill-audit.js';

/** Git's fixed id for a tree with no files. */
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;

interface TreeEntry {
  mode: string;
  sha: string;
  path: string;
}

export interface SkillVersion {
  commit: string;
  /** Git hash of the skill folder: equal hashes mean identical files. */
  tree: string;
  files: SkillFile[];
}

function git(args: string[], cwd: string): Buffer {
  return execFileSync('git', args, {
    cwd,
    maxBuffer: MAX_OUTPUT_BYTES,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
}

/** A bare copy of a skills repo. Nothing is checked out, so no file in it can run or be loaded. */
export class SkillRepo {
  private constructor(
    private readonly dir: string,
    readonly head: string,
  ) {}

  /** Fetches the latest commit and the `commits` already approved. */
  static fetch(url: string, commits: string[], workDir: string): SkillRepo {
    const dir = mkdtempSync(join(workDir, 'repo-'));
    git(['init', '--quiet', '--bare'], dir);
    const head = git(['ls-remote', '--', url, 'HEAD'], dir).toString().split(/\s/)[0];
    if (!/^[0-9a-f]{40}$/.test(head)) throw new Error(`${url}: no HEAD commit found`);
    git(['fetch', '--quiet', '--no-tags', '--depth=1', '--', url, ...new Set([head, ...commits])], dir);
    return new SkillRepo(dir, head);
  }

  read(skill: string, commit: string): SkillVersion {
    const entries = this.entries(commit);
    const folders = entries
      .filter((entry) => posix.basename(entry.path) === 'SKILL.md')
      .map((entry) => posix.dirname(entry.path))
      .filter((folder) => posix.basename(folder) === skill);
    if (folders.length !== 1) {
      const at = commit.slice(0, 8);
      throw new Error(
        folders.length
          ? `its repo has more than one copy at ${at}, so the audit cannot tell which would be installed (found ${folders.length}: ${folders.join(', ')})`
          : `no ${skill}/SKILL.md in its repo at ${at}`,
      );
    }

    const prefix = `${folders[0]}/`;
    const files = entries
      .filter((entry) => entry.path.startsWith(prefix))
      .map((entry) => this.readFile(entry, entry.path.slice(prefix.length)));
    const tree = git(['rev-parse', `${commit}:${folders[0]}`], this.dir).toString().trim();
    return { commit, tree, files };
  }

  /** `--text` stops a file from being passed off as binary to keep it out of the diff. */
  diff(to: SkillVersion, from?: SkillVersion): string {
    const args = ['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--text', '--stat', '--patch'];
    return git([...args, from?.tree ?? EMPTY_TREE, to.tree], this.dir).toString('utf-8');
  }

  private entries(commit: string): TreeEntry[] {
    return git(['ls-tree', '-r', '-z', '--full-tree', commit], this.dir)
      .toString('utf-8')
      .split('\0')
      .filter(Boolean)
      .map((line) => {
        const tab = line.indexOf('\t');
        const [mode, , sha] = line.slice(0, tab).split(' ');
        return { mode, sha, path: line.slice(tab + 1) };
      });
  }

  private readFile(entry: TreeEntry, path: string): SkillFile {
    // The skills tool replaces a link with the file it points to, which may be outside the audited folder.
    if (entry.mode === '120000') throw new Error(`${path} is a symbolic link, which cannot be audited`);
    if (entry.mode === '160000') throw new Error(`${path} is a git submodule, which cannot be audited`);
    return {
      path,
      sha: entry.sha,
      executable: entry.mode === '100755',
      content: git(['cat-file', 'blob', entry.sha], this.dir),
    };
  }
}
