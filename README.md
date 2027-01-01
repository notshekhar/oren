<p align="center"><img src="branding/icon-512.png" width="128" alt="oren"></p>

<h1 align="center">oren</h1>

<p align="center">Claude Code, Codex and all your other coding agents in one app.<br>macOS, Windows and Linux.</p>

<p align="center"><a href="#install">Install</a> · <a href="#what-it-does">What it does</a> · <a href="#keys">Keys</a> · <a href="#develop">Develop</a></p>

<p align="center"><img src="branding/readme/oren.webp" width="900" alt="Asked for an app that counts tea, the agent makes one. It opens beside the chat. Told about three cups, the agent writes them down in it, and the app shows them at once."></p>

<p align="center"><em>Ask for a small app, and it opens beside the chat. Then you and your agents both use it.</em></p>

oren brings no model of its own. Each agent brings its own tools, login and
models; oren gives them one window, keeps their threads, and shows what they
did and what it cost.

<p align="center"><picture><source media="(prefers-color-scheme: light)" srcset="branding/readme/window-light.webp"><img src="branding/readme/window-dark.webp" width="900" alt="oren's window: threads of several agents in the sidebar, one of them open with its changes"></picture></p>

<table>
<tr>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: light)" srcset="branding/readme/switch-light.webp"><img src="branding/readme/switch-dark.webp" width="430" alt="The model picker open over a chat whose usage limit is reached, with Codex's models"></picture><br><b>Out of usage? Carry on with another agent.</b> It gets the thread so far.</td>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: light)" srcset="branding/readme/subthreads-light.webp"><img src="branding/readme/subthreads-dark.webp" width="430" alt="Three subthreads of one chat, two of them asking a question that is answered from the footer"></picture><br><b>Agents hand out work to each other.</b> You answer their questions in one place.</td>
</tr>
</table>

## Install

**macOS and Linux**

```
curl -fsSL https://raw.githubusercontent.com/notshekhar/oren/main/install.sh | bash
```

- macOS: installs `oren.app` into `/Applications` (or `~/Applications` when that
  isn't writable). Open it from Spotlight.
- Linux: installs into `~/.local/share/oren`, adds oren to your application menu,
  and links an `oren-desktop` command into `~/.local/bin`.

The first time it opens oren. Run it again to update: an oren that is running is
restarted as the new one, and a closed one stays closed.

**Windows**, in PowerShell

```
irm https://raw.githubusercontent.com/notshekhar/oren/main/install.ps1 | iex
```

It installs for you alone, without an administrator, and puts oren in the Start
menu. Or download `oren-win32-x64.exe` from the releases and run it. The
installer is not signed, so SmartScreen asks first: **More info → Run anyway**.
To remove it: Settings → Apps → Installed apps.

Pin a version or remove it on macOS and Linux:

```
curl -fsSL https://raw.githubusercontent.com/notshekhar/oren/main/install.sh | bash -s -- --version vX.Y.Z
curl -fsSL https://raw.githubusercontent.com/notshekhar/oren/main/install.sh | bash -s -- --uninstall
```

Builds: `darwin-arm64`, `darwin-x64`, `linux-x64`, `linux-arm64`, `win32-x64`. The
Mac app is not notarized; the installer clears macOS's quarantine flag so it opens.

You don't need Node, Claude Code or Codex installed: oren downloads each agent
the first time you use it. Sign in from **Settings → Agents**.

## What it does

- **Any ACP agent.** Claude Code and Codex are there from the start. Add more from the
  [ACP registry](https://agentclientprotocol.com) in Settings → Agents;
  oren downloads them into `~/.oren/agents` and checks their checksums.
- **loop**, when you have it installed: oren runs your own
  [loop](https://github.com/notshekhar/loop) (1.5.0 or newer) with its models.
- **Sign in, update, switch off.** Settings → Agents shows each agent's
  version, whether an update is out, and whether you're signed in.
- **Everything the agent sends:** streaming replies, thinking, tool calls and
  diffs, plans and todos, modes (including Codex's plan mode), models and
  thinking levels, slash commands, and `/compact`.
- **Questions and permissions.** When an agent asks you something (Claude's
  AskUserQuestion, Codex's questions) or wants permission, oren shows a card
  with every option the agent sent. Prompts survive a window reload.
- **Notifications.** oren tells you when an agent asks something or finishes
  while you're in another app, and the sidebar marks threads that are waiting
  on you or finished unseen.
- **Background shells** the agent starts show in the footer, the title bar
  and the sidebar.
- **Usage.** Settings → Usage shows plan limits and what each agent cost.
- **Queue messages** while a turn runs; `⌘↵` on an empty input stops the turn
  and sends the queue as one message.
- **Paste or drop files** anywhere in the window: images go in inline, other
  files and folders as paths.
- **oren's own MCP server**, given to every agent. Through it an agent can:
  - show pages in its reply: charts, diagrams, comparisons, and forms whose
    answers go back to it;
  - make artifacts (pages, documents, diagrams, code) that preview in the
    chat and open beside it; every thread in a folder shares them;
  - make mini apps: small tools with a page, a server and data of their own,
    which you open beside the chat and find again under Apps (`⌘⌥O`). Agents
    use them too, and you can go back to an older version;
  - start subthreads on any agent, model and effort, which report back when
    they finish (and can message their parent on the way);
  - read and change oren's settings.
- **API collections**, kept as files in your project, in the right panel.
  Send HTTP, GraphQL, SSE, WebSocket, Socket.IO and UDP requests, script and
  test them, run a folder, or serve it as a mock. Agents can add and change
  requests, environments and variables too.
- **Your MCP servers.** Add stdio, HTTP or SSE servers in Settings → MCP
  servers; every agent gets the ones switched on.
- **Your other machines.** Work on another computer's projects with its
  agents, from this one. Turn on Tailscale in Settings → Machines on both
  (it's built in; nothing to install), share one, and type its code on the
  other. Then pick the machine at the top of the sidebar and all of oren is
  that machine: its chats, terminals, usage, databases and settings. Move a
  chat between machines from its right-click menu. Files you drop are copied
  to it, and chats you opened stay readable while it is off.
- **Branch from any message**, pin threads to the top (right-click), and find a
  chat's subthreads and branches in its footer.

### Keys

| Keys              | Does                                         |
| ----------------- | -------------------------------------------- |
| `⌘L`              | back to the input                            |
| `⌘↵` (empty input)| stop the turn and send the queued messages   |
| `⌘=` `⌘-` `⌘0`    | zoom the conversation, not the interface     |
| `⌥⌘B` `⇧⌘B`       | show the right panel; make it full width     |
| `⌥⌘→` `⌥⌘←` `⌥⌘W` | next, previous and close panel tab           |
| `⇧⌘A` `⇧⌘D` `⇧⌘E` | API, Database, Files                         |
| `⌥⌘A` `⌥⌘J` `⌥⌘P` | Artifacts, Script Sandbox, Device            |
| `⌘J` `⌘D` `⇧⌘J`   | Terminal, Diff, Browser                      |
| `⌘,`              | settings                                     |

Change any of them in Settings → Keybindings.

The input has a code editor's keys: `⌘↑` `⌘↓` go to the start and end, `⌥↑`
`⌥↓` move a line and `⇧⌥↑` `⇧⌥↓` copy it, `⇧⌘K` deletes it, `⌘L` selects it,
`Tab` and `⇧Tab` indent, `⌃J` joins the next line, and `⌘C` or `⌘X` with nothing
selected takes the whole line.

## Your data

Everything oren keeps lives in `~/.oren`:

| Path               | What                                     |
| ------------------ | ---------------------------------------- |
| `~/.oren/oren.db`      | threads, messages, settings and costs    |
| `~/.oren/agents/`    | the agents oren downloaded               |
| `~/.oren/apps/`      | your mini apps and their data            |
| `~/.oren/machines/`  | copies of threads run on other machines  |
| `~/.oren/received/`  | files dropped here from other machines   |
| `~/.oren/tailnet/`   | this machine's Tailscale sign-in         |

Uninstalling leaves `~/.oren` alone. Set `OREN_HOME` to use another folder.

## Develop

Needs [Bun](https://bun.sh) 1.5.0 or newer, and [Go](https://go.dev/dl) for the built-in Tailscale.

```
bun install
bun run dev          # build and open the app from source
bun run test         # typecheck + every test
bun run package      # package for this machine → apps/desktop/release/
```

`bun run test` is the real typecheck — the bundlers only transpile. Don't run
a bare `bun test` at the root: the web app's tests are vitest-only and hang
under it.

| Folder                | What                                                   |
| --------------------- | ------------------------------------------------------ |
| `apps/desktop`        | Electron main process: the agents, ACP, the database   |
| `apps/web`            | the window's UI                                        |
| `apps/marketing`      | the website                                            |
| `packages/transcript` | how a thread's messages are stored and replayed        |
| `branding`            | the icon                                               |

The first launch tells the story of the planet oren is named after. Settings →
General → The story of Oren plays it again, in a development build only.

### Packaging any platform from any machine

oren has no native add-ons, so every target builds anywhere with Bun:

```
cd apps/desktop
bun package.ts linux-x64     # or darwin-arm64, darwin-x64, linux-arm64
```

The agents' own programs are not in the app: oren downloads Claude's and Codex's
the first time each one starts, and the packager downloads the target's
Electron.

### Releasing

```
bun run bump patch                      # or minor, major, x.y.z
git commit -am "Release vX.Y.Z: …"
git tag vX.Y.Z && git push origin main vX.Y.Z
```

The tag runs `.github/workflows/release.yml`: typecheck and tests, the five
builds (each checked to hold the target's binaries, not the build machine's),
then a GitHub release with checksums that `install.sh` verifies.

## Credits

The planet and the sky of the first launch are made from NASA's
[Blue Marble](https://visibleearth.nasa.gov/collection/1484/blue-marble) and
[Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851).

oren's window began as a fork of [T3 Code](https://github.com/t3-tools/t3code)'s
([notice](apps/web/NOTICE.md)).

## License

[MIT](LICENSE). The parts that come from others keep their own licenses, which
are beside them. The agents' names and logos belong to their makers.
