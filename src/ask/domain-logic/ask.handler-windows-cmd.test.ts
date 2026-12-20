import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import type { ProviderConfig, ResolvedProviderEntry } from '../../shared/provider/common';
import { createAskContext } from '../test/utils/ask-context.spec.util';
import { readFirstText } from '../test/utils/text-content.spec.util';
import { handleAsk } from './ask.handler';

const FAKE_CMD_PATH = fileURLToPath(new URL('../test/fixtures/fake-stdin-cli/fake-stdin-cli.cmd', import.meta.url));
const TEST_TIMEOUT_MS = 30_000;
const PROMPT = '- first "quoted" line\nsecond line with %PATH% & echo injected\nthird line: åäö ß 日本語 ^ | < > !';

const createCmdContext = (): ResolvedProviderEntry => {
  const stdin = { promptArg: '-' };
  const ask = { args: ['exec'], stdin };
  const commands: ProviderConfig['commands'] = { ask };
  const baseContext = createAskContext({ commands, outputFormat: 'text' });
  const context: ResolvedProviderEntry = { ...baseContext, binaryPath: FAKE_CMD_PATH };

  return context;
};

describe.runIf(process.platform === 'win32')('FEATURE: multi-line prompts for a .cmd provider CLI', () => {
  it(
    'GIVEN an npm-style .cmd CLI that reads stdin WHEN asked with a multi-line prompt THEN the CLI receives it unchanged',
    async () => {
      const context = createCmdContext();

      const result = await handleAsk(context, { prompt: PROMPT });

      expect(readFirstText(result)).toBe(PROMPT);
    },
    TEST_TIMEOUT_MS
  );
});
