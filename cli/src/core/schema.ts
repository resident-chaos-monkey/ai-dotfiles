import { z } from 'zod';

export const CanonicalFrontmatterSchema = z
  .object({
    title: z.string().optional(),
    name: z.string().optional(),
    type: z.enum(['rule', 'command', 'skill']).optional(),
    compatible_tools: z.array(z.string()).optional(),
    description: z.string().optional(),
    globs: z.string().optional(),
    alwaysApply: z.boolean().optional(),
  })
  .passthrough();

export type CanonicalFrontmatter = z.infer<typeof CanonicalFrontmatterSchema>;

export function validateFrontmatter(
  frontmatter: unknown,
  sourcePath: string,
): { ok: true; data: CanonicalFrontmatter } | { ok: false; errors: string[] } {
  const result = CanonicalFrontmatterSchema.safeParse(frontmatter);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  const errors = result.error.issues.map(
    (issue) => `${sourcePath}: ${issue.path.join('.')} — ${issue.message}`,
  );
  return { ok: false, errors };
}
