import { readdirSync, readFileSync, statSync } from 'fs';
import { join, basename } from 'path';
import { parseFrontmatter } from './frontmatter.js';
import type { CatalogItem, ArtifactType } from '../types.js';

function readMarkdownFiles(dir: string): string[] {
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md')
      .map((f) => join(dir, f));
  } catch {
    return [];
  }
}

function itemFromFile(
  filePath: string,
  type: ArtifactType,
): CatalogItem {
  const { frontmatter } = parseFrontmatter(readFileSync(filePath, 'utf-8'));
  const id = basename(filePath, '.md');
  return {
    id,
    type,
    sourcePath: filePath,
    compatibleTools: Array.isArray(frontmatter.compatible_tools)
      ? (frontmatter.compatible_tools as string[])
      : [],
    description:
      typeof frontmatter.description === 'string'
        ? frontmatter.description
        : undefined,
  };
}

export function scanRules(agentDir: string): CatalogItem[] {
  return readMarkdownFiles(join(agentDir, 'rules')).map((f) =>
    itemFromFile(f, 'rule'),
  );
}

export function scanCommands(agentDir: string): CatalogItem[] {
  return readMarkdownFiles(join(agentDir, 'prompts', 'commands')).map((f) =>
    itemFromFile(f, 'command'),
  );
}

export function scanSkills(agentDir: string): CatalogItem[] {
  const skillsDir = join(agentDir, 'skills');
  let entries: string[];
  try {
    entries = readdirSync(skillsDir);
  } catch {
    return [];
  }
  return entries
    .filter((name) => {
      try {
        return statSync(join(skillsDir, name)).isDirectory();
      } catch {
        return false;
      }
    })
    .map((name) => {
      const skillFile = join(skillsDir, name, 'SKILL.md');
      let compatibleTools: string[] = [];
      let description: string | undefined;
      try {
        const { frontmatter } = parseFrontmatter(
          readFileSync(skillFile, 'utf-8'),
        );
        compatibleTools = Array.isArray(frontmatter.compatible_tools)
          ? (frontmatter.compatible_tools as string[])
          : [];
        description =
          typeof frontmatter.description === 'string'
            ? frontmatter.description
            : undefined;
      } catch {
        // no SKILL.md or unreadable — include the dir anyway
      }
      return {
        id: name,
        type: 'skill' as const,
        sourcePath: join(skillsDir, name),
        compatibleTools,
        description,
      };
    });
}

export function scanAll(agentDir: string): CatalogItem[] {
  return [
    ...scanRules(agentDir),
    ...scanCommands(agentDir),
    ...scanSkills(agentDir),
  ];
}
