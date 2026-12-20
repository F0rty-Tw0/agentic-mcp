import fs from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { providersFileSchema } from '../shared';
import type { CommandDef, ProviderConfig } from '../shared';

type JsonRecord = Readonly<Record<string, unknown>>;

const PROVIDERS_SCHEMA_URL = new URL('./providers.schema.json', import.meta.url);
const COMMANDS_PATH: string[] = ['$defs', 'commands'];
const ASK_PATH: string[] = [...COMMANDS_PATH, 'properties', 'ask'];
const SESSIONS_PATH: string[] = [...COMMANDS_PATH, 'properties', 'sessions'];
const OTHER_COMMAND_PATH: string[] = [...COMMANDS_PATH, 'additionalProperties'];
const COMMAND_DEF_STDIN_PATH: string[] = ['$defs', 'commandDef', 'properties', 'stdin'];
const STDIN_PATH: string[] = ['properties', 'stdin'];
const START_WITH_ID_PATH: string[] = ['properties', 'flags', 'properties', 'startWithId'];

const isJsonRecord = (value: unknown): value is JsonRecord => typeof value === 'object' && value !== null;

const readChild = (node: unknown, key: string): unknown => (isJsonRecord(node) ? node[key] : undefined);

const readSchemaNode = async (nodePath: string[]): Promise<unknown> => {
  const content = await fs.readFile(PROVIDERS_SCHEMA_URL, 'utf8');
  const parsedJson: unknown = JSON.parse(content);
  const node = nodePath.reduce(readChild, parsedJson);

  return node;
};

const buildProvidersInput = (stdin: unknown, commandName: string): unknown => {
  const ask: CommandDef = { args: ['run'] };
  const input: ProviderConfig['input'] = { method: 'positional' };
  const stdinCommand = { args: ['run'], stdin };
  const commands = { ask, [commandName]: stdinCommand };
  const provider = {
    enabled: true,
    description: 'Example provider',
    command: 'example-cli',
    timeout: 120000,
    env: {},
    outputFormat: 'text',
    commands,
    input
  };
  const providers = { example: provider };
  const result = { configVersion: 1, providers };

  return result;
};

const isStdinAccepted = (stdin: unknown, commandName = 'ask'): boolean => {
  const providersInput = buildProvidersInput(stdin, commandName);
  const parsed = providersFileSchema.safeParse(providersInput);

  return parsed.success;
};

describe('FEATURE: ask stdin settings for Windows .cmd CLIs', () => {
  describe('GIVEN providers.schema.json', () => {
    it('WHEN reading the command definition THEN stdin is documented', async () => {
      const stdin = await readSchemaNode(COMMAND_DEF_STDIN_PATH);

      expect(readChild(stdin, 'description')).toContain('.cmd');
    });

    it('WHEN reading the ask command THEN stdin is allowed and startWithId is not', async () => {
      const stdin = await readSchemaNode([...ASK_PATH, ...STDIN_PATH]);
      const startWithId = await readSchemaNode([...ASK_PATH, ...START_WITH_ID_PATH]);

      expect(stdin).toBeUndefined();
      expect(startWithId).toBe(false);
    });

    it('WHEN reading the sessions command THEN stdin is not allowed', async () => {
      const stdin = await readSchemaNode([...SESSIONS_PATH, ...STDIN_PATH]);

      expect(stdin).toBe(false);
    });

    it('WHEN reading any other command THEN stdin is not allowed', async () => {
      const stdin = await readSchemaNode([...OTHER_COMMAND_PATH, ...STDIN_PATH]);

      expect(stdin).toBe(false);
    });
  });

  describe('GIVEN the Zod providers schema', () => {
    it('WHEN ask.stdin is an empty object THEN the config is accepted', () => {
      const isAccepted = isStdinAccepted({});

      expect(isAccepted).toBe(true);
    });

    it('WHEN ask.stdin has args and promptArg THEN the config is accepted', () => {
      const isAccepted = isStdinAccepted({ args: [], promptArg: '-' });

      expect(isAccepted).toBe(true);
    });

    it('WHEN promptArg is empty THEN the config is rejected', () => {
      const isAccepted = isStdinAccepted({ promptArg: '' });

      expect(isAccepted).toBe(false);
    });

    it('WHEN ask.stdin has a misspelled key THEN the config is rejected', () => {
      const isAccepted = isStdinAccepted({ promtArg: '-' });

      expect(isAccepted).toBe(false);
    });

    it('WHEN stdin is set on the sessions command THEN the config is rejected', () => {
      const isAccepted = isStdinAccepted({}, 'sessions');

      expect(isAccepted).toBe(false);
    });

    it('WHEN stdin is set on the review command THEN the config is rejected', () => {
      const isAccepted = isStdinAccepted({}, 'review');

      expect(isAccepted).toBe(false);
    });
  });
});
