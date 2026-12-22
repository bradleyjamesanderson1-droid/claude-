// Called by the Claude Code hooks: node send-state.mjs <state>
// Sends that one word to the companion server. Claude Code also offers event details
// (prompt, tool input) on stdin; this script never reads them.
// Always exits 0 with no output, and gives up after 300 ms, whether or not the server is running.
import { request } from 'node:http';

const quit = () => process.exit(0);
process.on('uncaughtException', quit);
setTimeout(quit, 300);

const state = process.argv[2];
if (!['idle', 'thinking', 'working', 'done', 'error'].includes(state)) quit();

request({
  host: '127.0.0.1',
  port: Number(process.env.PIP_PORT) || 4747,
  method: 'POST',
  path: `/state/${state}`,
  agent: false,
}, quit).on('error', quit).end();
