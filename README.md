# GameProbe

**Your AI can build a game. Can it prove the game works?**

Your AI coding assistant can build an HTML5 game in seconds—but can it prove the game actually works? GameProbe is an open-source, browser-based test runner built with TypeScript and Playwright that automates player inputs, verifies UI states, and catches runtime errors before your users do. Designed to fit directly into your CI pipeline, it runs headless browser tests and generates clean HTML and JSON reports on every commit. This release is an early v0.1.0 MVP focused on deterministic scripted testing, laying the foundational groundwork for autonomous AI playtesting on our roadmap.

GameProbe is an open-source, browser-based test runner for HTML5 games. The first version runs scripted player actions in a real browser, captures browser errors, checks UI/game state, takes screenshots, and writes an HTML + JSON report.

> Status: early MVP (v0.1.0). This version is a deterministic test runner, not an autonomous AI player. AI-driven exploration, visual play analysis, and automatic bug fixes are planned extensions—not implemented features.

## 中文说明

GameProbe 是 HTML5 游戏的自动化测试运行器（TypeScript + Playwright）。你的 AI 能几秒写出一个网页游戏，但它能证明游戏真的能玩吗？GameProbe 用脚本模拟玩家操作（点击、按键、输入、等待、截图），检查界面状态（可见/隐藏/可用/文本），捕获控制台错误和失败请求，生成 HTML + JSON 报告，并给出适合 CI 的退出码。早期 MVP，确定性执行，不是自主 AI 玩家。MIT 许可证。

## What it does today

- Opens an HTTP/HTTPS game URL in Chromium, Firefox, or WebKit.
- Executes scripted `click`, `press`, `fill`, `wait`, and `screenshot` steps.
- Checks whether selectors are visible, hidden, enabled, disabled, or contain expected text.
- Captures `console.error`, uncaught page errors, and failed network requests.
- Saves screenshots and produces `report.html` plus `report.json`.
- Returns a failing process exit code when a step, assertion, or browser runtime error fails—useful in CI.

## Quick start

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/myc20102026-alt/gameprobe.git
cd gameprobe
npm install
npx playwright install chromium
npm run demo:test
```

After it finishes, open `reports/report.html` in your browser. The demo command starts a tiny local game server, runs the configured test, and shuts the server down.

## Test your own HTML5 game

1. Start your game locally, for example at `http://127.0.0.1:5173`.
2. Copy `examples/gameprobe.config.json` to `my-game.config.json`.
3. Change `baseUrl`, then update the `steps` and `checks` to match your game's buttons and UI selectors.
4. Run:

```bash
npm run build
npx gameprobe test --config my-game.config.json --out my-game-report
```

You can override the configured base URL:

```bash
npx gameprobe test --config my-game.config.json --url http://127.0.0.1:5173 --out my-game-report
```

## Configuration reference

```json
{
  "baseUrl": "http://127.0.0.1:5173",
  "startPath": "/",
  "browser": "chromium",
  "timeoutMs": 5000,
  "viewport": { "width": 1280, "height": 800 },
  "steps": [
    { "name": "Start", "action": "click", "selector": "#start" },
    { "name": "Move right", "action": "press", "value": "ArrowRight" },
    { "name": "Enter player name", "action": "fill", "selector": "#player-name", "value": "Tester" },
    { "name": "Wait for animation", "action": "wait", "ms": 300 },
    { "name": "Capture screen", "action": "screenshot" }
  ],
  "checks": [
    { "name": "Score is visible", "selector": "#score", "expect": "visible" },
    { "name": "Ready label is present", "selector": "#status", "expect": "text", "value": "Ready" }
  ]
}
```

### Supported actions

| Action | Required fields | Behavior |
|---|---|---|
| `click` | `selector` | Clicks the first matching element |
| `press` | `value` | Presses a Playwright keyboard key, e.g. `ArrowRight`, `Space`, `Enter` |
| `fill` | `selector`, `value` | Fills an input or textarea |
| `wait` | optional `ms` | Waits for the specified number of milliseconds (default 300) |
| `screenshot` | none | Captures a full-page screenshot |

### Supported checks

| Expectation | Meaning |
|---|---|
| `visible` | Element must be visible |
| `hidden` | Element must be hidden |
| `enabled` | Element must be enabled |
| `disabled` | Element must be disabled |
| `text` | Element text must include the configured `value` |

## Project structure

```text
gameprobe/
├── .github/workflows/gameprobe-example.yml
├── examples/
│   ├── gameprobe.config.json
│   └── sample-game/index.html
├── scripts/
│   └── demo-test.cjs
├── src/
│   ├── cli.ts
│   ├── config.ts
│   ├── report.ts
│   ├── runner.ts
│   └── types.ts
├── package.json
└── tsconfig.json
```

## Roadmap

- [x] Browser automation runner
- [x] Scripted keyboard and mouse interaction
- [x] UI assertions
- [x] Browser error capture
- [x] Screenshot + HTML/JSON reports
- [x] Example game and CI workflow
- [ ] Game templates for Phaser and PixiJS
- [ ] Canvas-based visual state snapshots and diffing
- [ ] Deterministic random-action fuzzing with replayable seeds
- [ ] Optional AI agent that proposes test actions (human-reviewable)
- [ ] Issue export for GitHub

## Safety and scope

Only test games and websites you own or are authorized to test. GameProbe loads the target page in a real browser, so use a local development server or a trusted staging environment. Do not point it at private services or third-party systems without permission.

GameProbe reports observations, not guaranteed diagnoses. A console error or failed request may be harmless; review the report before filing a bug.

## Contributing

Issues and pull requests are welcome. Please include a minimal reproduction, the relevant config, and a report artifact when possible.

## License

MIT. See [LICENSE](LICENSE).
