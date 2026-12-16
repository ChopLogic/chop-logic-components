export const VALID_BUMPS: readonly ['patch', 'minor', 'major'];
export function runReleaseVersion(
  bump: 'patch' | 'minor' | 'major',
  options?: {
    runCommand?: (
      command: string,
      args: string[],
      options?: { capture?: boolean },
    ) => string | undefined;
    probeGit?: (args: string[]) => number;
    readPackageJson?: () => { version: string };
  },
): void;
