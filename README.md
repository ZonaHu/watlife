# WatLife

An unofficial 3D University of Waterloo campus life game that runs in the browser. Pick a program, go to class in MC, study in DC, apply for co-op and graduate. The interface is in Chinese and English.

**Play:** [campus.sola-spin.com](https://campus.sola-spin.com/) or [zonahu.github.io/watlife](https://zonahu.github.io/watlife/)

[中文说明](#中文说明)

> WatLife is a fan project. It is not affiliated with or endorsed by the University of Waterloo, Grand River Transit, GO Transit or Tim Hortons, and it uses no official logos.

## Run it

You need Node.js 22 and [pnpm](https://pnpm.io/).

```bash
pnpm install
pnpm dev        # http://localhost:5183
pnpm test       # rules, saves and replays
pnpm build      # writes dist/
pnpm build:pages  # writes dist-pages/, the GitHub Pages edition under /watlife/
```

Useful addresses: `/?explore` skips the opening, `/?nogame` shows the campus without the game, `/?places=dc` opens one building.

## Where things are

| Path | What it does |
|---|---|
| `src/main.js`, `src/world.js`, `src/buildings.js` | Scene, camera, terrain and buildings |
| `src/sim.js` | Trains, traffic, background walkers and geese |
| `src/life/core.js` | The student-life model: timetables, grades, co-op and graduation. No DOM and no three.js |
| `src/life/game.js` | The game's interface on top of the model |
| `src/life/programs.js`, `questions.js`, `names.js` | Programs, quiz and interview questions, fictional names and employers |
| `src/life/parallel.js`, `src/decade/` | Parallel lives, and the ten years after graduation |
| `src/detail/` | Close-up models: ION station, DC, trains and people |
| `src/en.js` | English text, keyed by the Chinese original |
| `public/campus.json`, `public/indoor.json` | Map data made from OpenStreetMap |
| `tools/` | Tests and the map-data scripts |

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/ZonaHu/watlife/issues), in English or Chinese. For a larger change, please open an issue first.

- Start your branch from `source` and open the pull request against `source`. The `main` branch only holds the built files that GitHub Pages serves.
- Run `pnpm test` and `pnpm build` before you open a pull request.
- Saves store the player's inputs and replay them. A change to the rules or to the order of random draws in `src/life/` can change old saves, so say so in the pull request.
- Add both the Chinese and the English for any new text.
- Keep students, instructors and employers fictional. Do not add official logos, or images, music or models that you do not have the right to share.
- Say when something is a guess. Room layouts that are not mapped are labelled as illustrative in the game.

### Review and release

1. Every pull request runs the tests and both builds. A first-time contributor's run waits for the maintainer to approve it.
2. The maintainer reviews and merges. Changes to dependencies, build files, workflows and outside addresses get a closer look, so please explain them.
3. Merging does not publish anything. The maintainer runs the **Publish to GitHub Pages** workflow to update zonahu.github.io/watlife, and releases campus.sola-spin.com separately.

## What is real and what is made up

Building outlines, roads, paths, tracks, stops and the DC ground-floor plan come from OpenStreetMap. E7 room numbers and seat counts come from the university's public booking information. Facades, furniture, most room layouts, timetables, people, employers, grades, money and hiring results are illustrative or invented, and are not real statistics.

## Map data

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/). This covers `public/campus.json` and `public/indoor.json`. Please keep the attribution in anything you build from them.

To rebuild them:

```bash
curl "https://api.openstreetmap.org/api/0.6/map.json?bbox=-80.5560,43.4625,-80.5330,43.4790" -o osm-raw.json
python3 tools/build_campus.py osm-raw.json public/campus.json
python3 tools/build_indoor.py osm-raw.json public/campus.json public/indoor.json
```

A fresh download contains newer map edits, so the result will differ from the files here.

## Privacy

The game keeps its saves in the browser. Anonymous counts are only sent from the two public sites, and players can turn them off there. A local copy or a fork sends nothing.

## License

- **Code:** [MIT](LICENSE). By opening a pull request you agree to share your contribution under the same license.
- **Map data** (`public/campus.json`, `public/indoor.json`): ODbL, see [Map data](#map-data).
- **Images, videos and the WatLife logo in `public/`:** not covered by the MIT license. Please ask in an issue before reusing them elsewhere.

## 中文说明

WatLife 是一款在浏览器里玩的非官方滑铁卢大学校园模拟游戏：选专业、去 MC 上课、去 DC 自习、找 co-op、毕业。界面支持中英文。与滑铁卢大学、Grand River Transit、GO Transit、Tim Hortons 无关，没有使用官方标志。

本地运行需要 Node.js 22 和 pnpm：先 `pnpm install`，再 `pnpm dev`，然后打开 http://localhost:5183 。

想参与的话：

- 问题和想法请发到 [Issues](https://github.com/ZonaHu/watlife/issues)，中英文都可以。改动较大时请先开 issue 聊一下。
- 从 `source` 分支开始改，PR 也提到 `source`。`main` 只放 GitHub Pages 用的构建文件。
- 提交前跑 `pnpm test` 和 `pnpm build`。
- 存档靠重放玩家的操作来恢复。改了 `src/life/` 里的规则或随机数顺序，旧存档的结果可能会变，请在 PR 里说明。
- 新文字请同时写中文和英文。
- 学生、老师和雇主都保持虚构。不要加入官方标志，也不要加入没有授权的图片、音乐或模型。

每个 PR 会自动跑测试和构建，由维护者审核后合并。合并后不会自动上线，维护者手动发布到 zonahu.github.io/watlife，campus.sola-spin.com 另行更新。改动依赖、构建配置或外部网址时，请在 PR 里说明原因。代码采用 [MIT 许可证](LICENSE)，提交 PR 即表示同意以同一许可证分享你的改动。`public/` 里的图片、视频和 WatLife 标志不在 MIT 范围内，想用到别处请先开 issue 问一声。地图数据 © OpenStreetMap 贡献者，按 ODbL 授权。
