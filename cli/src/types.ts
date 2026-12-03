export type ToolTarget = 'grok' | 'grok-user' | 'claude' | 'claude-user';
export type ArtifactType = 'rule' | 'command' | 'skill';
export type SyncVerb = 'created' | 'updated' | 'unchanged';

export interface Manifest {
  version: 1;
  files: string[];
  dirs: string[];
}

export interface ToolConfig {
  rules?: string[];
  commands?: string[];
  skills?: string[];
  mcp?: string[];
}

export interface CatalogItem {
  id: string;
  type: ArtifactType;
  sourcePath: string;
  compatibleTools: string[];
  description?: string;
}

export interface AgentSyncState {
  version: number;
  claude?: ToolConfig;
  'claude-user'?: ToolConfig;
  /** Grok Build (desktop app and CLI), workspace. */
  grok?: ToolConfig;
  /** Grok Build (desktop app and CLI), user level. */
  'grok-user'?: ToolConfig;
  /** Extra items per machine profile, added when DOTFILES_PROFILE matches the key. */
  profiles?: Record<string, Partial<Record<ToolTarget, ToolConfig>>>;
}

export interface SyncResult {
  created: string[];
  updated: string[];
  unchanged: string[];
  removed: string[];
  errors: string[];
}

export interface ParsedFile {
  frontmatter: Record<string, unknown>;
  body: string;
}
