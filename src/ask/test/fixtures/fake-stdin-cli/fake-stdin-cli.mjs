// Fake provider CLI for the Windows .cmd test. It accepts only the arguments "exec -", reads the prompt from stdin
// and prints it back unchanged. fake-stdin-cli.cmd starts it the way an npm-installed CLI is started on Windows.
import process from 'node:process';
import { text } from 'node:stream/consumers';

const EXPECTED_ARGS = 'exec -';
const receivedArgs = process.argv.slice(2).join(' ');

if (receivedArgs !== EXPECTED_ARGS) {
  process.stderr.write(`error: unexpected arguments ${JSON.stringify(receivedArgs)}\n`);
  process.exit(2);
}

const prompt = await text(process.stdin);

process.stdout.write(prompt);
