# cli-args

Declarative CLI argument builder — converts ask tool arguments into CLI string arrays for provider command execution.

## What It Does

- Takes `AskToolArgs` (prompt, flags, model, etc.) and the provider's command config
- Produces a `string[]` suitable for passing to `cross-spawn` as child process arguments
- Handles flag resolution (boolean flags, key-value flags, leveled flags with allowed values)
- Supports file arguments (`--file` repeated per file; a flag that ends in `=`, such as codex's `--image=`, is joined with the file into one argument), sandbox mode flags, and stdin delivery
- Respects the provider's `input.method` setting (`positional` vs `stdin`) for prompt delivery
- Sends the prompt on stdin when the CLI is a `.cmd` or `.bat` file on Windows and the provider's ask command has a `stdin` object, because `cmd.exe` cannot take a line break in an argument
- Appends optional flags: model, working directory, auto mode, sandbox, effort, max budget, system prompt

## Structure

| Directory       | Purpose          |
| --------------- | ---------------- |
| `domain-logic/` | Argument builder |

## Key Files

- `domain-logic/arg.builder.ts` — `buildArgArray()` — converts tool args + provider config into a `BuiltArgs` object containing the CLI args array and optional stdin input
- `domain-logic/prompt-delivery.builder.ts` — `buildPromptDelivery()` — decides whether the prompt is an argument or stdin text, and which leading arguments go with it

## Integration Tests

None. This module is a pure data transformation (args in, string array out) with no I/O or side effects. Full coverage is achieved through unit tests. The arg builder is exercised indirectly through `ask/` integration tests when real provider commands are spawned; `ask.handler-windows-cmd.test.ts` covers the `.cmd` case and runs only on Windows.

## Unit Tests

7 `.spec.ts` files covering flag resolution, positional vs stdin modes, the Windows `.cmd` argument lists of the bundled providers, sandbox flags, file arguments, leveled flag validation, and edge cases.
