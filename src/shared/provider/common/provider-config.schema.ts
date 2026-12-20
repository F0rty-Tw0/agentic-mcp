import { z } from 'zod';

import type { OutputFormat } from '../../mcp-protocol/common';
import { MAX_TIMER_DELAY_MS } from './provider-timeout.const';

const PROVIDER_NAME_REGEX = /^[a-z][a-z0-9-]{0,31}$/;
const RESERVED_PROVIDER_NAMES: string[] = ['providers'];
const PROVIDER_NAME_FORMAT_MESSAGE =
  'provider name must be lowercase alphanumeric with hyphens (a-z, 0-9, -), start with a letter, max 32 chars';
const reservedProviderNameIssue = {
  message: `provider name must not be a reserved name: ${RESERVED_PROVIDER_NAMES.join(', ')}`
};

const providerNameFormatSchema = z.string().regex(PROVIDER_NAME_REGEX, PROVIDER_NAME_FORMAT_MESSAGE);
const providerNameSchema = providerNameFormatSchema.refine(
  (name) => !RESERVED_PROVIDER_NAMES.includes(name),
  reservedProviderNameIssue
);

const leveledFlagSchema = z.object({
  flag: z.string(),
  values: z.array(z.string()).min(1)
});

const flagValueSchema = z.union([z.string(), z.array(z.string()).min(1), leveledFlagSchema, z.null(), z.undefined()]);
const ENV_VAR_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

const supportLevelSchema = z.enum(['stable', 'beta', 'experimental', 'community']);
const outputFormatSchema: z.ZodType<OutputFormat> = z.enum(['json', 'stream-json', 'text']);

const streamingCommandSchema = z.object({
  trailingArgs: z.array(z.string()).optional(),
  outputFormat: outputFormatSchema.optional()
});

const askStdinSchema = z.strictObject({
  args: z.array(z.string()).optional(),
  promptArg: z.string().min(1).optional()
});

const ASK_STDIN_COMMAND = 'ask';
const ASK_STDIN_SCOPE_MESSAGE = `stdin is only allowed on commands.${ASK_STDIN_COMMAND}`;
const START_WITH_ID_COMMAND = 'sessions';
const START_WITH_ID_SCOPE_MESSAGE = `startWithId is only allowed on commands.${START_WITH_ID_COMMAND}.flags`;
const commandFlagsSchema = z.object({ startWithId: z.string().min(1).optional() }).catchall(flagValueSchema);

const commandDefSchema = z.object({
  args: z.array(z.string()).optional(),
  trailingArgs: z.array(z.string()).optional(),
  flags: commandFlagsSchema.optional(),
  streaming: streamingCommandSchema.optional(),
  stdin: askStdinSchema.optional(),
  placement: z.enum(['end', 'beforePrompt']).optional()
});

type CommandDefMap = Record<string, z.infer<typeof commandDefSchema>>;

const checkStartWithIdScope = (commands: CommandDefMap, context: z.RefinementCtx): void => {
  for (const [name, command] of Object.entries(commands)) {
    const isMisplaced = name !== START_WITH_ID_COMMAND && command.flags?.startWithId !== undefined;
    const issue = {
      code: 'custom' as const,
      path: [name, 'flags', 'startWithId'],
      message: START_WITH_ID_SCOPE_MESSAGE
    };

    if (isMisplaced) context.addIssue(issue);
  }
};

const checkAskStdinScope = (commands: CommandDefMap, context: z.RefinementCtx): void => {
  for (const [name, command] of Object.entries(commands)) {
    const isMisplaced = name !== ASK_STDIN_COMMAND && command.stdin !== undefined;
    const issue = { code: 'custom' as const, path: [name, 'stdin'], message: ASK_STDIN_SCOPE_MESSAGE };

    if (isMisplaced) context.addIssue(issue);
  }
};

const commandMapSchema = z.record(z.string(), commandDefSchema);
const askRequiredIssue = { message: 'commands must include an "ask" command definition' };
const askCommandsSchema = commandMapSchema.refine((commands) => 'ask' in commands, askRequiredIssue);
const commandsSchema = askCommandsSchema.superRefine(checkStartWithIdScope).superRefine(checkAskStdinScope);

const inputSchema = z.object({
  method: z.enum(['flag', 'positional', 'stdin'])
});

const TIMER_DELAY_LIMIT_MESSAGE = `must be at most ${MAX_TIMER_DELAY_MS} ms (Node timer limit)`;
const positiveNumberSchema = z.number().positive();
const timerDelayMsSchema = positiveNumberSchema.max(MAX_TIMER_DELAY_MS, TIMER_DELAY_LIMIT_MESSAGE);

const versionCheckSchema = z.object({
  flag: z.string(),
  pattern: z.string().optional()
});

const providerConfigSchema = z.object({
  enabled: z.boolean(),
  description: z.string(),
  supportLevel: supportLevelSchema.optional(),
  command: z.string(),
  timeout: timerDelayMsSchema,
  idleTimeout: timerDelayMsSchema.optional(),
  acceptResultOnTimeout: z.boolean().optional(),
  resultExitGraceMs: timerDelayMsSchema.optional(),
  maxConcurrency: z.number().int().positive().optional(),
  queueTimeoutMs: timerDelayMsSchema.optional(),
  env: z.record(z.string(), z.string().nullable()),
  envPassthrough: z.array(z.string().regex(ENV_VAR_NAME_PATTERN)).optional(),
  prerequisites: z.array(z.string()).optional(),
  versionCheck: versionCheckSchema.optional(),
  outputFormat: outputFormatSchema,
  commands: commandsSchema,
  input: inputSchema
});

export const providersFileSchema = z.object({
  $schema: z.string().optional(),
  configVersion: z.literal(1),
  providers: z.record(providerNameSchema, providerConfigSchema)
});

export type FlagValue = z.infer<typeof flagValueSchema>;

export type SupportLevel = z.infer<typeof supportLevelSchema>;

export type AskStdin = z.infer<typeof askStdinSchema>;

export type CommandDef = z.infer<typeof commandDefSchema>;

export type ProviderConfig = z.infer<typeof providerConfigSchema>;

export type ProvidersFile = z.infer<typeof providersFileSchema>;
