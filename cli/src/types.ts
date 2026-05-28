export type ToolTarget = 'cursor' | 'claude';
export type ArtifactType = 'rule' | 'command' | 'skill';
export type SyncVerb = 'created' | 'updated' | 'unchanged';

export interface CatalogItem {
  id: string;
  type: ArtifactType;
  sourcePath: string;
  compatibleTools: string[];
  description?: string;
}

export interface AgentSyncState {
  version: number;
  cursor?: {
    rules?: string[];
    commands?: string[];
    skills?: string[];
    mcp?: string[];
  };
  claude?: {
    rules?: string[];
    commands?: string[];
    skills?: string[];
    mcp?: string[];
  };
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
