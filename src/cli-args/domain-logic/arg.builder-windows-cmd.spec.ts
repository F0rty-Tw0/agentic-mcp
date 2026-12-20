import fs from 'node:fs/promises';
import process from 'node:process';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BuiltArgs } from '../../ask/common';
import { buildNativeSessionArgs, buildStartSessionArgs } from '../../ask/utils/session-flag-args.util';
import { providersFileSchema } from '../../shared';
import type { ProviderConfig } from '../../shared';
import { createCliArgsConfig } from '../test/utils/cli-args-config.spec.util';
import { buildArgArray } from './arg.builder';

const PROVIDERS_JSON_URL = new URL('../../config/providers.json', import.meta.url);
const CMD_PATH = String.raw`C:\npm\example.cmd`;
const EXE_PATH = String.raw`C:\bin\example.exe`;
const PROMPT = '- first line\nsecond line';
const GUARDED_PROMPT = ` ${PROMPT}`;
const SESSION_ID = 'native-1';
const COPILOT_TRAILING_ARGS: string[] = [
  '--allow-all',
  '--disable-builtin-mcps',
  '--no-ask-user',
  '--max-autopilot-continues',
  '50',
  '-s',
  '--no-color'
];

const readBundledProvider = async (name: string): Promise<ProviderConfig> => {
  const content = await fs.readFile(PROVIDERS_JSON_URL, 'utf8');
  const parsedJson: unknown = JSON.parse(content);
  const provider = providersFileSchema.parse(parsedJson).providers[name];

  if (!provider) throw new Error(`Expected the bundled config to define ${name}`);

  return provider;
};

const buildFirstCall = async (name: string, binaryPath = CMD_PATH): Promise<BuiltArgs> => {
  const config = await readBundledProvider(name);
  const builtArgs = buildArgArray(config, { prompt: PROMPT, model: 'm1' }, { binaryPath });

  return builtArgs;
};

const buildResumedCall = async (name: string): Promise<BuiltArgs> => {
  const config = await readBundledProvider(name);
  const sessionArgs = buildNativeSessionArgs(config, SESSION_ID);
  const builtArgs = buildArgArray(config, { prompt: PROMPT, model: 'm1' }, { binaryPath: CMD_PATH, sessionArgs });

  return builtArgs;
};

describe('FEATURE: prompts for a Windows .cmd CLI', () => {
  beforeEach(() => {
    vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GIVEN the bundled claude config', () => {
    it('WHEN building a first call THEN -p stays as a switch and the prompt goes unchanged on stdin', async () => {
      const result = await buildFirstCall('claude');

      expect(result.args).toStrictEqual(['-p', '--model', 'm1', '--output-format', 'json']);
      expect(result.stdinInput).toBe(PROMPT);
    });

    it('WHEN building a resumed call THEN the resume flag comes last', async () => {
      const result = await buildResumedCall('claude');

      expect(result.args).toStrictEqual(['-p', '--model', 'm1', '--output-format', 'json', '--resume', SESSION_ID]);
      expect(result.stdinInput).toBe(PROMPT);
    });

    it('WHEN building a stream_live call THEN the streaming args are used', async () => {
      const config = await readBundledProvider('claude');

      const result = buildArgArray(config, { prompt: PROMPT, stream_live: true }, { binaryPath: CMD_PATH });

      expect(result.args).toStrictEqual(['-p', '--verbose', '--output-format', 'stream-json']);
      expect(result.stdinInput).toBe(PROMPT);
    });
  });

  describe('GIVEN the bundled codex config', () => {
    it('WHEN building a first call THEN an unguarded - takes the place of the prompt', async () => {
      const result = await buildFirstCall('codex');

      expect(result.args).toStrictEqual(['exec', '-', '-m', 'm1', '--json']);
      expect(result.stdinInput).toBe(PROMPT);
    });

    it('WHEN building a resumed call THEN resume and the id stay right before the -', async () => {
      const result = await buildResumedCall('codex');

      expect(result.args).toStrictEqual(['exec', '-m', 'm1', 'resume', SESSION_ID, '-', '--json']);
      expect(result.stdinInput).toBe(PROMPT);
    });

    it('WHEN building a resumed call with files THEN --image cannot take resume and the id as more images', async () => {
      const config = await readBundledProvider('codex');
      const sessionArgs = buildNativeSessionArgs(config, SESSION_ID);

      const result = buildArgArray(config, { prompt: PROMPT, files: ['a.png', 'b.png'] }, { binaryPath: EXE_PATH, sessionArgs });

      expect(result.args).toStrictEqual(['exec', '--image=a.png', '--image=b.png', 'resume', SESSION_ID, GUARDED_PROMPT, '--json']);
    });
  });

  describe('GIVEN the bundled copilot config', () => {
    it('WHEN building a first call THEN -p is left out', async () => {
      const result = await buildFirstCall('copilot');

      expect(result.args).toStrictEqual(['--model', 'm1', ...COPILOT_TRAILING_ARGS]);
      expect(result.stdinInput).toBe(PROMPT);
    });

    it('WHEN building a call that starts a session THEN the start flag comes last', async () => {
      const config = await readBundledProvider('copilot');
      const sessionArgs = buildStartSessionArgs(config, SESSION_ID);

      const result = buildArgArray(config, { prompt: PROMPT }, { binaryPath: CMD_PATH, sessionArgs });

      expect(result.args).toStrictEqual([...COPILOT_TRAILING_ARGS, `--session-id=${SESSION_ID}`]);
    });

    it('WHEN building a resumed call THEN the resume flag comes last', async () => {
      const result = await buildResumedCall('copilot');

      expect(result.args).toStrictEqual(['--model', 'm1', ...COPILOT_TRAILING_ARGS, '--resume', SESSION_ID]);
      expect(result.stdinInput).toBe(PROMPT);
    });
  });

  describe('GIVEN the bundled gemini config', () => {
    it('WHEN building a first call THEN -p is left out', async () => {
      const result = await buildFirstCall('gemini');

      expect(result.args).toStrictEqual(['-m', 'm1', '--output-format', 'json']);
      expect(result.stdinInput).toBe(PROMPT);
    });

    it('WHEN building a resumed call THEN the resume flag comes last', async () => {
      const result = await buildResumedCall('gemini');

      expect(result.args).toStrictEqual(['-m', 'm1', '--output-format', 'json', '--resume', SESSION_ID]);
      expect(result.stdinInput).toBe(PROMPT);
    });
  });

  describe('GIVEN the bundled opencode config', () => {
    it('WHEN building a first call THEN no message argument is passed', async () => {
      const result = await buildFirstCall('opencode');

      expect(result.args).toStrictEqual(['run', '-m', 'm1', '--format', 'json']);
      expect(result.stdinInput).toBe(PROMPT);
    });

    it('WHEN building a resumed call THEN the session flag comes last', async () => {
      const result = await buildResumedCall('opencode');

      expect(result.args).toStrictEqual(['run', '-m', 'm1', '--format', 'json', '--session', SESSION_ID]);
      expect(result.stdinInput).toBe(PROMPT);
    });
  });

  it('GIVEN the bundled droid config WHEN building a first call THEN no prompt argument is passed', async () => {
    const result = await buildFirstCall('droid');

    expect(result.args).toStrictEqual(['exec', '-m', 'm1', '--output-format', 'json']);
    expect(result.stdinInput).toBe(PROMPT);
  });

  it('GIVEN an .exe CLI WHEN building args THEN the prompt stays an argument', async () => {
    const result = await buildFirstCall('codex', EXE_PATH);

    expect(result.args).toStrictEqual(['exec', GUARDED_PROMPT, '-m', 'm1', '--json']);
    expect(result.stdinInput).toBeUndefined();
  });

  it('GIVEN a provider without ask.stdin WHEN building args THEN the prompt stays an argument', () => {
    const config = createCliArgsConfig();

    const result = buildArgArray(config, { prompt: PROMPT }, { binaryPath: CMD_PATH });

    expect(result.args).toStrictEqual(['run', GUARDED_PROMPT]);
    expect(result.stdinInput).toBeUndefined();
  });

  it('GIVEN a provider that always reads stdin WHEN building args THEN ask.stdin is ignored', () => {
    const stdin = { args: ['other'], promptArg: '-' };
    const config = createCliArgsConfig({ method: 'stdin', stdin });

    const result = buildArgArray(config, { prompt: PROMPT }, { binaryPath: CMD_PATH });

    expect(result.args).toStrictEqual(['run']);
    expect(result.stdinInput).toBe(PROMPT);
  });

  it('GIVEN session args before the prompt and no promptArg WHEN building args THEN nothing takes the place of the prompt', () => {
    const baseConfig = createCliArgsConfig({ stdin: {}, trailingArgs: ['--json'] });
    const sessions = { placement: 'beforePrompt' } as const;
    const commands = { ...baseConfig.commands, sessions };
    const config: ProviderConfig = { ...baseConfig, commands };

    const result = buildArgArray(config, { prompt: PROMPT }, { binaryPath: CMD_PATH, sessionArgs: ['resume', SESSION_ID] });

    expect(result.args).toStrictEqual(['run', 'resume', SESSION_ID, '--json']);
  });
});
