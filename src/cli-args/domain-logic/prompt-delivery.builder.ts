import process from 'node:process';

import type { AskStdin, CommandDef, ProviderConfig } from '../../shared/provider/common';
import { guardPromptArg } from '../utils';

const WINDOWS_BATCH_FILE_PATTERN = /\.(?:cmd|bat)$/i;

type PromptDeliveryInput = {
  readonly config: ProviderConfig;
  readonly askCmd: CommandDef;
  readonly prompt: string;
  readonly binaryPath?: string;
};

type PromptDelivery = {
  readonly leadingArgs: string[];
  readonly promptArgs: string[];
  readonly stdinInput?: string;
};

// cmd.exe runs .cmd and .bat files and cannot take a line break in an argument, so the prompt has to go on stdin.
const resolveWindowsStdin = (promptDeliveryInput: PromptDeliveryInput): AskStdin | undefined => {
  const { askCmd, binaryPath = '' } = promptDeliveryInput;
  const isBatchFile = WINDOWS_BATCH_FILE_PATTERN.test(binaryPath);

  if (process.platform !== 'win32' || !isBatchFile) return;

  return askCmd.stdin;
};

export const buildPromptDelivery = (promptDeliveryInput: PromptDeliveryInput): PromptDelivery => {
  const { config, askCmd, prompt } = promptDeliveryInput;
  const { args: leadingArgs = [] } = askCmd;
  const stdinDelivery: PromptDelivery = { leadingArgs, promptArgs: [], stdinInput: prompt };

  if (config.input.method === 'stdin') return stdinDelivery;

  const windowsStdin = resolveWindowsStdin(promptDeliveryInput);

  if (!windowsStdin) {
    const argumentDelivery: PromptDelivery = { leadingArgs, promptArgs: [guardPromptArg(prompt)] };

    return argumentDelivery;
  }

  const { args = leadingArgs, promptArg } = windowsStdin;
  const promptArgs: string[] = [];

  if (promptArg != null) promptArgs.push(promptArg);

  const windowsDelivery: PromptDelivery = { leadingArgs: args, promptArgs, stdinInput: prompt };

  return windowsDelivery;
};
