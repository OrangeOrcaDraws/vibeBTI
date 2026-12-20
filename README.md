# vibeBTI

[English](locales/en.md) · [简体中文](locales/zh.md) · [繁體中文](locales/zh-Hant.md) · [日本語](locales/ja.md) · [한국어](locales/ko.md) · [Español](locales/es.md) · [Português (Brasil)](locales/pt-BR.md)

**Your MBTI vs. what your AI actually thinks of you.**

Ask your coding assistant for a personality card and a roast based on how you work together. One Skill, one analysis, two illustrated results. Includes 16 normal and 18 roast types, with layouts in English, Simplified and Traditional Chinese, Japanese, Korean, Spanish and Brazilian Portuguese.

## Start

[Download vibebti v0.3.0 (ZIP)](https://github.com/OrangeOrcaDraws/vibeBTI/releases/download/v0.3.0/vibebti-v0.3.0.zip)

For Codex, extract the ZIP into `~/.agents/skills/`. The file should be at `~/.agents/skills/vibebti/SKILL.md`. Check the skill picker in a new conversation. If needed, restart Codex. For another agent, use its skills folder. No npm install is required.

Try one of these prompts:

- “What's my vibeBTI? Use only my Codex chats from the last 30 days.”
- “测一下我的 AI 编程人格，正常版和恶搞版都要。”
- “日本語で辛口診断だけお願いします。”

The agent handles collection and rendering. You can request either card separately. Analysis uses your current model and its normal usage allowance. The scripts have no network calls or npm dependencies. Use Node.js 22.15+ with native SQLite and Zstandard support. Chrome, Chromium, Edge or Brave enables automatic PNG export. Otherwise open the standalone HTML and choose Save PNG.

## Privacy and coverage

The default lightweight scan samples recent files separately for each source. Each file-based source gets up to 48 files, 24 MiB of input and 512 retained turns before deduplication. After prioritizing recent files the reader rotates across modification dates. Large JSONL files contribute opening and closing windows. The sampler gives quieter tools a share proportional to the square root of their activity and favors different dates, times, tasks and sessions. Task labels are approximate, not personality scores. Long records, oversized documents, subagents and older files may be skipped. SQLite sources have separate query limits. The analysis sample contains up to 48 redacted turns with an estimated 4,500-token ceiling. The count describes observed activity, not a complete account history.

Use --days N to narrow the observed time window. Only request --full for a slower, more memory-intensive historical scan. Format and safety limits still apply. Do not automatically retry an incomplete sample with --full. Scope it to the tools you intend to share. A hosted agent may transmit the sample to its model provider. Redaction can miss sensitive prose. Use an on-device model for private analysis or give the agent a hand-reviewed export. Keep intermediate files private. Never share a bundle or verdict as a poster.

| Source | Coverage |
| --- | --- |
| Claude Code, Codex, Antigravity, DeepSeek Harness | Previously exercised on real Mac histories and synthetic fixtures |
| Gemini CLI, Pi, Cursor | Format fixtures. Cursor agent transcripts by default, optional read-only database |
| OpenCode | Read-only SQLite fixture for MessageV2 session/message/part tables, top-level user text only. Honors OPENCODE_DB and XDG_DATA_HOME |
| Other tools | User-provided JSON, JSONL, Markdown or text. Label speaker roles or supply user text only |

File access, installed skills and history availability differ by agent. No cloud history is fetched. At least 20 usable turns are required. The cards describe collaboration habits for fun.

## Command reference

From the skill directory, substitute a new private directory for RUN and a new output directory for OUT. The collector refuses to overwrite an existing bundle.

1. `node scripts/collect.mjs --only codex --days 30 --out RUN/bundle.json`. Run with --help for all source IDs. Use --custom-path FILE for an export alone. Use --inspect only in a private terminal.
2. Have your current agent use [the rubric](references/rubric.md) and [Humanizer](references/humanizer.md) to create RUN/verdict.json from the sample and stats. The renderer reads the stats directly from the bundle. The same model edits in Chinese, English or Japanese and checks claims against the original sample. Only private sample positions go in the evidence object. The script checks references, not meaning.
3. `node scripts/render.mjs RUN/verdict.json --bundle RUN/bundle.json --out-dir OUT`. Use --mode normal or --mode roast for one result. --html-only skips browser launch. --no-quotes hides the whole signature scene.

The full development checkout also contains tests, fictional examples and a maintainer-only packager. Run `node --test` and `python3 scripts/package.py` there. The ZIP contains only runtime files, documentation, license and 34 WebP stickers. Original art and development previews remain local.
