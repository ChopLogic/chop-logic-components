export function resolveSpecifier(fromFile: string, spec: string): string | null;
export function rewriteDeclarationContent(
  content: string,
  filePath: string,
): { content: string; unresolved: string[] };
export function fixDtsExtensions(distPath?: string): {
  changedFiles: number;
  unresolved: Array<{ file: string; spec: string }>;
};
