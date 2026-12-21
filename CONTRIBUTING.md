# Contributing to WatLife

[中文](#参与-watlife)

Thanks for helping. Bug reports, ideas, translations and phone testing are as useful as code. Write in English or Chinese.

## Report a bug or suggest something

Open an [issue](https://github.com/ZonaHu/watlife/issues/new/choose). For a bug, your device, browser and the steps to repeat it help the most.

## Change the code

1. For anything bigger than a small fix, open an issue first so we can agree on it.
2. Fork the repository and create a branch from `source`. You need Node.js 22 and [pnpm](https://pnpm.io/).
3. Run `pnpm install`, then `pnpm dev`, and open http://localhost:5183.
4. Read [AGENTS.md](AGENTS.md). It says which file does what, and which changes break players' saves. If you use an AI tool, make sure it reads that file, and check its work yourself before you send it.
5. Run `pnpm test`, `pnpm build` and `pnpm build:pages`.
6. Open a pull request against `source`. Add before and after screenshots if the screen changed.

Keep each pull request to one topic. Small ones are reviewed sooner.

## What happens next

The tests and both builds run on every pull request. If it is your first one, they wait until the maintainer approves the run. The maintainer then reviews and merges it. The site at https://zonahu.github.io/watlife/ is updated by hand later, so a merged change does not show up at once.

By opening a pull request you agree to share your contribution under the [MIT license](LICENSE).

---

# 参与 WatLife

谢谢你来帮忙。报 bug、提想法、校对翻译、用真手机试玩，都和写代码一样有用。中英文都可以。

## 报 bug 或提建议

请开一个 [issue](https://github.com/ZonaHu/watlife/issues/new/choose)。报 bug 时，写清设备、浏览器和重现步骤最有帮助。

## 改代码

1. 除了小修小补，请先开 issue 商量一下。
2. Fork 仓库，从 `source` 新建分支。需要 Node.js 22 和 [pnpm](https://pnpm.io/)。
3. 运行 `pnpm install` 和 `pnpm dev`，打开 http://localhost:5183 。
4. 读一遍 [AGENTS.md](AGENTS.md)，里面写了每个文件管什么，以及哪些改动会弄坏玩家的存档。用 AI 工具的话，请让它先读这个文件，提交前自己也检查一遍。
5. 运行 `pnpm test`、`pnpm build` 和 `pnpm build:pages`。
6. 向 `source` 提 PR。画面有变化的话，请附上前后截图。

一个 PR 只做一件事，小的 PR 审得更快。

## 提交之后

每个 PR 都会自动跑测试和两种构建。第一次提 PR 时，要等维护者批准才会开始跑。之后由维护者审核、合并。https://zonahu.github.io/watlife/ 由维护者另外手动更新，所以合并后不会马上看到变化。

提交 PR 即表示同意以 [MIT 许可证](LICENSE)分享你的改动。
