# config

Provider configuration loader — resolves and validates `providers.json` from multiple sources with Zod schema enforcement.

## What It Does

- Resolves the config file path from four sources in priority order:
  1. Explicit `--config` CLI flag
  2. `AGENTIC_MCP_CONFIG` environment variable
  3. User-local config (`~/.config/agentic-mcp/providers.json` on Unix, `%APPDATA%/agentic-mcp/providers.json` on Windows)
  4. Bundled default `providers.json` shipped with the package
- Reads and parses the JSON file
- Validates the config against a Zod schema (`providersFileSchema`) to catch misconfiguration early
- Warns on dangerous auto-mode flags (e.g., `--dangerously-skip-permissions`, `--yolo`)

## Key Files

- `loader.ts` — `loadConfig()` — multi-source config resolution and Zod validation
- `providers.json` — Default provider configurations for Claude, Codex, Copilot, Gemini, and OpenCode
- `providers.schema.json` — JSON Schema (generated from Zod) for external tooling

## Prompts for `.cmd` CLIs on Windows

npm installs a CLI on Windows as a `.cmd` file, and `cmd.exe` cannot take a line break in an argument. Set `commands.ask.stdin` when the CLI can read its prompt from stdin; every prompt to a `.cmd` or `.bat` file then goes there. On other platforms, for `.exe` CLIs and with `input.method: "stdin"` it has no effect.

- `"stdin": {}` leaves the prompt argument out
- `"stdin": { "promptArg": "-" }` puts `-` in its place (codex)
- `"stdin": { "args": [] }` replaces `args`, for example to drop a `-p` that needs a value (copilot, gemini)

In the bundled config claude, codex, copilot, gemini, opencode and droid have it. A provider without it gets the prompt as an argument, and a prompt with a line break fails with an error from the spawn.

## Integration Tests

None. Config loading is exercised indirectly through `server/` integration tests (which call `createServer()` -> `loadConfig()`). The `entry/` integration test also exercises the invalid `--config` path error flow. Direct integration testing would require controlling the filesystem config resolution chain, which is covered by unit tests with mocked `fs` operations.

## Unit Tests

7 `.spec.ts` files, including:

- `loader.spec.ts` — Config resolution priority, file reading, Zod validation, error handling
- `providers-config.spec.ts` — Schema validation, provider structure, dangerous flag detection
- `providers-ask-stdin.spec.ts` — where `stdin` is allowed in the Zod and JSON schemas
