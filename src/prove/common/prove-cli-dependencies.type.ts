import type { DetectedProvider } from '../../setup/common';

export type ProveCliDependencies = {
  readonly detectInstalledProviders: () => Promise<DetectedProvider[]>;
  readonly runCli: (subcommand: string, remainingArgs: string[], configPath?: string) => Promise<void>;
  readonly stdoutWrite: (text: string) => void;
  readonly stderrWrite: (text: string) => void;
};
