# Pip

An animated robot mascot in plain SVG and JavaScript, and a companion window that follows your
Claude Code sessions. No dependencies and no build step; you need Node 18 or newer.

## Run it

```bash
node pip/companion/server.mjs
```

- Companion: <http://127.0.0.1:4747/> (add `?outfit=beanie` to dress it)
- Playground: <http://127.0.0.1:4747/playground/>

To use another port, set `PIP_PORT` for both the server and Claude Code.

## Change the character

Edit `mascot/config.js`: name, shell colour, accent light, head size and `n`, visor, bolts, antenna and
eye colours. Shading is worked out from those colours.

| To change | Edit |
| --- | --- |
| Expressions | `mascot/expressions.js` (data only) |
| Outfits | `mascot/outfits.js` |
| Actions, and what each state does | `mascot/motion.js` |

## Use it in another page

Copy the `mascot` folder.

```js
import { Mascot } from './mascot/mascot.js';
const pip = new Mascot(document.querySelector('#pip'), { outfit: 'crown' });

pip.setState('thinking');     // idle, thinking, working, done, error
pip.setExpression('love');    // until the next state or expression
pip.setOutfit('none');
pip.play('dance');            // hop, spin, squish, nod, dance, sleep
pip.advance();                // next step of idle > thinking > working > done > idle
pip.setN(4);                  // head shape
pip.destroy();
```

`setState` accepts any state at any time, because real sessions skip steps.
Expressions with closed or symbol eyes (such as happy, error and done) don't blink. With
`prefers-reduced-motion`, nothing moves except blinks, and actions show as a pulse of the light.

## Claude Code hooks

The hooks are on for this project, in `.claude/settings.json` at the root of this repository.
`companion/hooks.json` is a spare copy. Run Claude Code on the same computer as the
server; cloud sessions can't reach it.

| Claude Code event | State |
| --- | --- |
| `UserPromptSubmit` | thinking |
| `PreToolUse` | working |
| `PostToolUseFailure` | error |
| `Stop` | done |

- **Private:** each hook sends one word in a URL. It never reads the event details Claude Code offers it,
  and the server never reads request bodies or logs requests.
- **Out of the way:** the first three run in the background. `Stop` runs after the reply is finished and
  takes about 50 ms (it gives up after 300 ms), so that `done` also arrives from `claude -p`. If the
  server is off, they all exit quietly.
- **Limit:** pressing Esc doesn't fire `Stop`, so Pip keeps its last state until your next prompt, or for
  10 minutes.

## Claude desktop app (plugin)

`plugin/` holds the same four hooks as a plugin, for tasks and chats in the desktop app. It uses `curl`,
so the app doesn't need to find Node, and sends the same single word to your own computer.

1. Make the upload file: `cd pip/plugin && zip -r ../pip-companion.zip .claude-plugin hooks`
2. In the Claude app, open **Plugins**, choose **Add** then **Upload plugin**, and pick the zip.
3. Start the Pip server, then start a new task.

Anthropic's docs say plugin hooks load in Cowork tasks, but are ignored in ordinary chats unless your
account has the unified Claude experience. They can't reach Pip from the web, the phone apps, cloud
tasks or Claude Duet. Uploaded plugins can also sync to Claude Code and cover all your projects there.
Having both the plugin and the project hooks on is fine: the server ignores quick repeats.

To remove it, open the plugin in the Claude app and choose **Remove** from its menu.

## Remove the project hooks

Delete the four entries that mention `pip/companion/send-state.mjs` from `.claude/settings.json`. If
nothing else is in that file, delete the file. Your global settings were never changed.
