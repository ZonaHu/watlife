<h1 align="center">WatLife</h1>

<p align="center">
  An unofficial 3D University of Waterloo campus life game that runs in the browser.<br>
  Pick a program, go to class in MC, study in DC, apply for co-op and graduate.
</p>

<p align="center">
  <a href="https://zonahu.github.io/watlife/"><b>Play in your browser</b></a>
  &nbsp;·&nbsp; <a href="#中文说明">中文说明</a>
  &nbsp;·&nbsp; <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p align="center">
  <a href="https://zonahu.github.io/watlife/"><img src="docs/readme/start.jpg" width="100%" alt="The WatLife start screen: the campus at night, with three ways to begin"></a>
</p>

> WatLife is a fan project. It is not affiliated with or endorsed by the University of Waterloo, Grand River Transit, GO Transit or Tim Hortons, and it uses no official logos.

**Play:** [zonahu.github.io/watlife](https://zonahu.github.io/watlife/). There is nothing to install and no account. The interface is in Chinese and English, and your save stays in your browser.

## What you can do

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/readme/station.jpg" alt="An ION train at the campus stop at night, next to the new-student form">
      <b>Start in 1A.</b> Arrive on the ION, pick a program and move into residence, then follow your timetable through each term.
    </td>
    <td width="50%" valign="top">
      <img src="docs/readme/ride.jpg" alt="A student on a bike in front of Dana Porter Library at dusk">
      <b>Ride the campus.</b> Go around at eye level by bike or on foot, by day, at dusk or at night.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/readme/route.jpg" alt="A map of the walk from UWP to DC for the first class of the day">
      <b>Get to class.</b> See the day's route on the map, then walk it at street level or drive it.
    </td>
    <td valign="top">
      <img src="docs/readme/coop.jpg" alt="Two co-op postings side by side: an industry job in Toronto and a research job on campus">
      <b>One summer, two co-ops.</b> Apply down two paths at once, a job in Toronto and research on campus, and see where each leads.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/readme/ranking.jpg" alt="The ranking form: eight co-op jobs with the employer ranking, the pay and a menu for your own ranking">
      <b>Ranking day.</b> Rank your co-op jobs 1 to 10 against the employers’ rankings. The lowest total matches first, as on WaterlooWorks. The other students are simulated.
    </td>
    <td valign="top">
      <img src="docs/readme/decade.jpg" alt="The first of three campus choices before the game jumps ahead ten years">
      <b>Ten years later.</b> Make three choices on campus, then jump ahead ten years.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/readme/timetable.jpg" alt="The timetable page: an example Monday with one change of class in time, one tight and one too far, next to a map of the walk">
      <b>Check your own timetable.</b> Enter your classes and their buildings and see whether you can walk to each one in time. This page works on its own, without the game.
    </td>
    <td valign="top">
      Walking distances come from OpenStreetMap paths and mapped entrances. They are estimates: stairs, lifts, bridges, tunnels and shortcuts through buildings are not counted.
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/readme/poster-yearbook.jpg" width="36%" alt="A yearbook poster for the class of 2031, with the pink tie on the Mathematics and Computer building">
  &nbsp;&nbsp;
  <img src="docs/readme/poster-decade.jpg" width="36%" alt="A ten-years-later poster with a sunset bridge and the result of the run">
</p>

<p align="center">You can save a poster of your class or of your ten years. There is also a goose chase from SLC to MC.</p>

Every person, employer, grade and dollar in these pictures is made up. See [What is real and what is made up](#what-is-real-and-what-is-made-up).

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
| `src/footways.js` | Walking routes between buildings, on footpaths, roads and plazas |
| `src/timetable/` | The timetable page (`/?timetable`): can you walk between your classes in time |
| `src/life/goosephone.js` | The card that sends players to the phone interviewer, hidden until he has a number |
| `src/en.js` | English text, keyed by the Chinese original |
| `public/campus.json`, `public/indoor.json` | Map data made from OpenStreetMap |
| `tools/` | Tests and the map-data scripts |
| `docs/readme/` | The pictures on this page |
| [`phone/`](phone/) | Mr. Goose, a phone interviewer: a separate server that answers a real phone number. The game runs without it |

## Contributing

Bug reports, ideas, translations and code are all welcome, in English or Chinese. Start with [CONTRIBUTING.md](CONTRIBUTING.md), or pick one of the [good first issues](https://github.com/ZonaHu/watlife/contribute). [AGENTS.md](AGENTS.md) has the rules for people and AI tools working in the code.

Pull requests go to `source`. The `main` branch only holds the built files that GitHub Pages serves. The maintainer reviews every pull request and updates the site by hand, so merging does not publish anything.

## What is real and what is made up

Building outlines, roads, paths, tracks, stops and the DC ground-floor plan come from OpenStreetMap. E7 room numbers and seat counts come from the university's public booking information. Facades, furniture, most room layouts, timetables, people, employers, grades, money and hiring results are illustrative or invented, and are not real statistics. Walking distances and times are estimates from OpenStreetMap ways and mapped entrances.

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
- **Images, videos and the WatLife logo in `public/` and `docs/`:** not covered by the MIT license. Please ask in an issue before reusing them elsewhere.

## 中文说明

<p align="center">
  <a href="https://zonahu.github.io/watlife/"><img src="docs/readme/start-zh.jpg" width="100%" alt="WatLife 开始画面：夜晚的校园，三种开始方式"></a>
</p>

WatLife 是一款在浏览器里玩的非官方滑铁卢大学校园模拟游戏：选专业、去 MC 上课、去 DC 自习、找 co-op、毕业。界面支持中英文。与滑铁卢大学、Grand River Transit、GO Transit、Tim Hortons 无关，没有使用官方标志。

**在线玩：** [zonahu.github.io/watlife](https://zonahu.github.io/watlife/)。不用安装，不用注册，存档留在你的浏览器里。

可以做的事（配图见[上面](#what-you-can-do)）：

- **从 1A 开始**：坐 ION 到校，选专业，住进宿舍，按课表过每个学期。
- **骑车逛校园**：骑车或走路，用平视角度逛校园，白天、黄昏、夜晚都可以。
- **去上课**：在地图上看当天的路线，跟着走一遍，或者开车走一遍。
- **查自己的课表**：填上每节课的时间和教学楼，看每个课间走不走得到。这一页不用进游戏就能用。
- **同一个夏天，两份 Co-op**：一份多伦多的企业实习，一份校内研究，两条路各投一份，看各自走到哪。
- **Ranking Day**：照 WaterlooWorks 的规则，给每个岗位填 1 到 10，和雇主的排名相加，和最小的先匹配。其他同学的排名是模拟的。
- **毕业十年后**：在校做三个选择，再快进十年。
- **保存海报**：毕业纪念册和十年海报都可以保存。另外还有一个从 SLC 跑到 MC 的大鹅追人小游戏。

图里的人物、雇主、成绩和金额都是虚构的。

本地运行需要 Node.js 22 和 pnpm：先 `pnpm install`，再 `pnpm dev`，然后打开 http://localhost:5183 。

想参与的话，请看 [CONTRIBUTING.md](CONTRIBUTING.md#参与-watlife)，也可以从[新手任务](https://github.com/ZonaHu/watlife/contribute)挑一个，中英文都可以。代码里的规则在 [AGENTS.md](AGENTS.md)。PR 请提到 `source`；`main` 只放 GitHub Pages 用的构建文件。每个 PR 由维护者审核，网站另外手动更新，合并后不会自动上线。

代码采用 [MIT 许可证](LICENSE)，提交 PR 即表示同意以同一许可证分享你的改动。`public/` 和 `docs/` 里的图片、视频和 WatLife 标志不在 MIT 范围内，想用到别处请先开 issue 问一声。地图数据 © OpenStreetMap 贡献者，按 ODbL 授权。
