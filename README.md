# WatLife

An unofficial 3D University of Waterloo campus life game that runs in the browser. Pick a program, go to class in MC, study in DC, apply for co-op and graduate. The interface is in Chinese and English.

**Play:** [zonahu.github.io/watlife](https://zonahu.github.io/watlife/)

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
| `src/ride/` | Campus ride at eye level (`/?ride`), by bike or on foot |
| `src/en.js` | English text, keyed by the Chinese original |
| `public/campus.json`, `public/indoor.json` | Map data made from OpenStreetMap |
| `tools/` | Tests and the map-data scripts |

## Contributing

Bug reports, ideas, translations and code are all welcome, in English or Chinese. Start with [CONTRIBUTING.md](CONTRIBUTING.md). [AGENTS.md](AGENTS.md) has the rules for people and AI tools working in the code.

Pull requests go to `source`. The `main` branch only holds the built files that GitHub Pages serves. The maintainer reviews every pull request and updates the site by hand, so merging does not publish anything.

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

The game keeps its saves in the browser. Anonymous counts are only sent from the public sites, and players can turn them off there. A local copy or a fork sends nothing.

## License

- **Code:** [MIT](LICENSE). By opening a pull request you agree to share your contribution under the same license.
- **Map data** (`public/campus.json`, `public/indoor.json`): ODbL, see [Map data](#map-data).
- **Images, videos and the WatLife logo in `public/`:** not covered by the MIT license. Please ask in an issue before reusing them elsewhere.

## 中文说明

WatLife 是一款在浏览器里玩的非官方滑铁卢大学校园模拟游戏：选专业、去 MC 上课、去 DC 自习、找 co-op、毕业。界面支持中英文。与滑铁卢大学、Grand River Transit、GO Transit、Tim Hortons 无关，没有使用官方标志。

本地运行需要 Node.js 22 和 pnpm：先 `pnpm install`，再 `pnpm dev`，然后打开 http://localhost:5183 。

想参与的话，请看 [CONTRIBUTING.md](CONTRIBUTING.md#参与-watlife)，中英文都可以。代码里的规则在 [AGENTS.md](AGENTS.md)。PR 请提到 `source`；`main` 只放 GitHub Pages 用的构建文件。每个 PR 由维护者审核，网站另外手动更新，合并后不会自动上线。

代码采用 [MIT 许可证](LICENSE)，提交 PR 即表示同意以同一许可证分享你的改动。`public/` 里的图片、视频和 WatLife 标志不在 MIT 范围内，想用到别处请先开 issue 问一声。地图数据 © OpenStreetMap 贡献者，按 ODbL 授权。
