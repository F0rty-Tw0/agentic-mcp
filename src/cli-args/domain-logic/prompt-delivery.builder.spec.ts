import process from 'node:process';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ProviderConfig } from '../../shared/provider/common';
import { createCliArgsConfig } from '../test/utils/cli-args-config.spec.util';
import { buildPromptDelivery } from './prompt-delivery.builder';

type InputMethod = ProviderConfig['input']['method'];

const CMD_PATH = String.raw`C:\npm\example.cmd`;
const PROMPT = 'first line\nsecond line';
const ASK_STDIN = { args: ['run', '--pipe'], promptArg: '-' };
const ASK_CMD = { args: ['run'], stdin: ASK_STDIN };
const STDIN_DELIVERY = { leadingArgs: ['run', '--pipe'], promptArgs: ['-'], stdinInput: PROMPT };
const ARGUMENT_DELIVERY = { leadingArgs: ['run'], promptArgs: [PROMPT] };

const deliver = (binaryPath?: string, method: InputMethod = 'positional'): unknown => {
  const config = createCliArgsConfig({ method });
  const delivery = buildPromptDelivery({ config, askCmd: ASK_CMD, prompt: PROMPT, binaryPath });

  return delivery;
};

describe('buildPromptDelivery', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GIVEN a win32 host', () => {
    beforeEach(() => {
      vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
    });

    it('WHEN the binary is a .cmd file THEN the prompt goes on stdin', () => {
      const delivery = deliver(CMD_PATH);

      expect(delivery).toStrictEqual(STDIN_DELIVERY);
    });

    it('WHEN the binary is a .BAT file in capitals THEN the prompt goes on stdin', () => {
      const delivery = deliver(String.raw`C:\npm\EXAMPLE.BAT`);

      expect(delivery).toStrictEqual(STDIN_DELIVERY);
    });

    it('WHEN the prompt is normally a flag value THEN the prompt goes on stdin', () => {
      const delivery = deliver(CMD_PATH, 'flag');

      expect(delivery).toStrictEqual(STDIN_DELIVERY);
    });

    it('WHEN the binary is an .exe file THEN the prompt stays an argument', () => {
      const delivery = deliver(String.raw`C:\bin\example.exe`);

      expect(delivery).toStrictEqual(ARGUMENT_DELIVERY);
    });

    it('WHEN only a folder name ends in .cmd THEN the prompt stays an argument', () => {
      const delivery = deliver(String.raw`C:\tools.cmd\example.exe`);

      expect(delivery).toStrictEqual(ARGUMENT_DELIVERY);
    });

    it('WHEN no binary path is given THEN the prompt stays an argument', () => {
      const delivery = deliver();

      expect(delivery).toStrictEqual(ARGUMENT_DELIVERY);
    });
  });

  it('GIVEN a linux host WHEN the binary is a .cmd file THEN the prompt stays an argument', () => {
    vi.spyOn(process, 'platform', 'get').mockReturnValue('linux');

    const delivery = deliver('/opt/example.cmd');

    expect(delivery).toStrictEqual(ARGUMENT_DELIVERY);
  });
});
