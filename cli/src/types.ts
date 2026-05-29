export type ToolTarget = 'cursor' | 'claude' | 'cursor-user' | 'claude-user';
export type ArtifactType = 'rule' | 'command' | 'skill';
export type SyncVerb = 'created' | 'updated' | 'unchanged';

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
  cursor?: ToolConfig;
  claude?: ToolConfig;
  'cursor-user'?: ToolConfig;
  'claude-user'?: ToolConfig;
}

export interface SyncResult {
  created: string[];
  updated: string[];
  unchanged: string[];
  errors: string[];
}

export interface ParsedFile {
  frontmatter: Record<string, unknown>;
  body: string;
}
