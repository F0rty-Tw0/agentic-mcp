import type { ChildProcess } from 'node:child_process';

import { spawn as crossSpawn } from 'cross-spawn';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ExecutionResult } from '../common';
import { TEST_EXECUTE_COMMAND_OPTIONS_STUB } from '../test/stubs/execute-command-options.stub';
import { createControllableChild } from '../test/utils/controllable-child.spec.util';
import { executeCommand } from './command-executor';

vi.mock('cross-spawn', () => {
  const mockedModule = { spawn: vi.fn() };

  return mockedModule;
});
vi.mock('./platform', () => {
  const killProcessMock = vi.fn().mockResolvedValue(true);
  const mockedModule = { killProcess: killProcessMock };

  return mockedModule;
});

type CrossSpawnResult = ChildProcess;

const baseOptions = { ...TEST_EXECUTE_COMMAND_OPTIONS_STUB, bypassSemaphore: false };

const drainMicrotasks = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0));
};

describe('executeCommand semaphore concurrency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GIVEN 5 in-flight commands WHEN a 6th is queued THEN it waits until a slot is released', async () => {
    const children = Array.from({ length: 6 }, () => createControllableChild());
    let callIndex = 0;

    vi.mocked(crossSpawn).mockImplementation(() => {
      const child = children[callIndex];
      const resolvedChild = child ?? children[0];

      callIndex += 1;

      expect(resolvedChild).toBeDefined();

      return resolvedChild?.child as unknown as CrossSpawnResult;
    });

    const runCommand = async (): Promise<ExecutionResult> => executeCommand(baseOptions);
    const promises = Array.from({ length: 6 }, runCommand);

    await drainMicrotasks();
    expect(crossSpawn).toHaveBeenCalledTimes(5);

    children[0]?.emitClose(0, null);

    await drainMicrotasks();
    expect(crossSpawn).toHaveBeenCalledTimes(6);

    children.slice(1).forEach((child) => {
      child.emitClose(0, null);
    });

    await Promise.all(promises);
  });

  it('GIVEN 5 in-flight commands and one fails with spawn error WHEN slot is released THEN queued command proceeds', async () => {
    const children = Array.from({ length: 6 }, () => createControllableChild());
    let callIndex = 0;

    vi.mocked(crossSpawn).mockImplementation(() => {
      const child = children[callIndex];
      const resolvedChild = child ?? children[0];

      callIndex += 1;

      expect(resolvedChild).toBeDefined();

      return resolvedChild?.child as unknown as CrossSpawnResult;
    });

    const promises = Array.from({ length: 6 }, async () => executeCommand(baseOptions));

    // Suppress unhandled rejection from the command that will error
    promises.forEach((promise) => {
      void promise.catch(vi.fn());
    });

    await drainMicrotasks();
    expect(crossSpawn).toHaveBeenCalledTimes(5);

    children[0]?.emitError(new Error('ENOENT'));

    await drainMicrotasks();
    expect(crossSpawn).toHaveBeenCalledTimes(6);

    children.slice(1).forEach((child) => {
      child.emitClose(0, null);
    });

    await Promise.allSettled(promises);
  });
});
