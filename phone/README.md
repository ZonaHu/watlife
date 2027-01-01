# Goose on the Line

**Call a phone number. A goose interviews you for a job. You hang up knowing what to fix.**

![Mr. Goose on the phone at his desk, next to the live call slip](docs/call.jpg)

Mr. Goose is the hiring manager at Pond and Associates. He is a Canada goose in a pink tie, he is completely serious, and he is sitting on your résumé. Students call him to practise a co-op interview: three questions, about five minutes. He belongs to [WatLife](../README.md), the campus game this folder lives in, where interviews are answered by clicking. On the phone you have to say it out loud. He asks follow-ups, notices when you interrupt, honks if you ramble, and reads you a verdict at the end. Your notes wait on the web page under a six-digit code.

It is a phone call because real first-round interviews often are, and a phone gives you nothing to hide behind: no script on screen, no backspace. It is a goose because it is hard to be terrified of a goose, and easy to call one again.

> Unofficial. Not connected to any university or employer. Mr. Goose is an AI, his company is made up, and there is no job.

## Try it on your computer

Node 22 or newer. This folder has its own packages, separate from the game.

```bash
cd phone
```

```bash
npm install
```

Without any account, a scripted understudy stands in for the AI. Its lines are fixed and its score is stamped as a sample.

```bash
UNDERSTUDY=1 npm run dev
```

With the real Mr. Goose:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm run dev
```

Open http://localhost:8080 and press **Call from this browser**. Hold the button to talk, or type. The browser plays the part of Twilio and sends the same messages, so the code behind it is the code behind the phone number.

From the terminal, `npm run call` plays a whole interview with a good candidate. `npm run call -- vague` and `npm run call -- cheeky` play worse ones.

## Connect a phone number

1. **Twilio.** You need an upgraded account, a voice number, and ConversationRelay switched on under Console → Voice → ConversationRelay. Access is not instant, so ask early.
2. **A server** that stays running and accepts WebSockets. There is a `Dockerfile` in this folder: tell the host that the root directory is `phone`. Set `ANTHROPIC_API_KEY`, `TWILIO_AUTH_TOKEN`, `PUBLIC_URL` and `PHONE_NUMBER` there (see `.env.example`). Leave `SIMULATOR` off. Run one instance: calls and notes are held in memory.
3. **The number.** In its voice settings, set "A call comes in" to a webhook, `POST`, `https://your-address/voice`.

Then call it. To show the number to players, fill in `LINE` in [`src/life/goosephone.js`](../src/life/goosephone.js). The game keeps quiet about him until you do.

## How it works

```mermaid
flowchart LR
  Caller <-->|voice| Twilio
  Twilio -->|"POST /voice"| App
  Twilio <-->|"ConversationRelay: text over WebSocket"| Call["call.js<br>turns, interruptions, silence"]
  Call <--> Rules["interview.js<br>where the interview stands"]
  Call <-->|streamed| Claude
  Claude -->|marks| Card["scorecard.js<br>adds up, checks quotes"]
  Card --> Page["Web page<br>notes by code"]
  subgraph App
    Call
    Rules
    Card
    Page
  end
```

**Rules in code, words from the model.** The model never decides how long the interview is or what it may do next. Before each reply the app sends a private note: which question this is, what to listen for, which moves are allowed. The reply starts with a silent cue such as `<follow>` or `<next>`, which the app strips and checks. One streamed request does both jobs, so no turn waits for a second round trip.

**Being interrupted.** When you talk over him, the request stops and the conversation keeps only the words you heard. If you had heard nothing, because you had only paused for breath, the turn is taken back: the interview rewinds and your next words join your last ones.

**Knowing when you have finished.** Twilio's turn detection judges by meaning as well as silence. Partial results show that a long answer is still going, so he never says "hello?" to somebody who is talking. After eighty seconds he honks.

**No dead air.** Marks are worked out while you ask him your questions. If a reply is slow, he says "Hm."

**An honest score.** The model marks four things from 1 to 5 and the app adds them up. A quote is shown only if you really said it. If you said too little, he says so instead of inventing a number.

**The phone keys.** 1 to 5 choose a job, `*` repeats the question, `0` honks at him.

| File | What it does |
|---|---|
| `src/server.js` | Web pages, Twilio webhooks, sockets |
| `src/call.js` | One phone call from pick-up to hang-up |
| `src/interview.js`, `src/questions.js` | The rules and the questions |
| `src/persona.js` | Who Mr. Goose is, and his private notes |
| `src/brain.js` | Claude: replies and marks |
| `src/understudy.js` | The script that replaces Claude when there is no key |
| `public/` | The office, the message slip and the browser phone |

## Settings worth knowing

- `GOOSE_MODEL` and `GOOSE_EFFORT` choose the model and how hard it thinks. `npm run latency` measures how long a caller waits for the first word with each. It calls the API and costs a few cents.
- `TTS_PROVIDER` and `TTS_VOICE` choose his voice. Empty means Twilio's default, ElevenLabs. If a call fails with error 64101, your account has no access to it: use `Google` or `Amazon`.
- `WATCH_KEY` opens `/?watch=KEY`, which shows a real call live on the 3D goose, without sound. It is for filming: anyone with the key can read along.

## Safety and privacy

- Webhooks must carry Twilio's signature. Each call gets a ticket, and a socket without one is closed.
- There are limits on calls at once, calls per number per day, and the length of a call.
- Callers are told in the first sentence that he is an AI and that this is practice.
- The app stores no audio and no phone numbers, and its logs contain neither numbers nor words. Notes are deleted after a day. What you say is sent as text to Anthropic's API, which has its own retention rules, and Twilio keeps its usual call log.
- What a caller says is treated as something a candidate said, never as an instruction. If somebody sounds truly upset, he drops the act.

## Tests

```bash
npm test
```

The tests cover interruptions, pauses, silence, rambling, failures of the AI, dropped lines, forged webhooks and the scoring. They use no network. They do not judge how funny or fair Mr. Goose is: for that, call him.

## Credits

Built with [Twilio ConversationRelay](https://www.twilio.com/docs/voice/conversationrelay), [Claude](https://platform.claude.com) and [three.js](https://threejs.org). The 3D goose is adapted from the game's own, in [`src/goose.js`](../src/goose.js). The honk is synthesised in `scripts/honk.js`. Fonts: Barlow Condensed and Courier Prime, SIL Open Font License.

MIT licence, see [LICENSE](../LICENSE).
