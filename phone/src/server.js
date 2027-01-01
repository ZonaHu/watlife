import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import twilio from 'twilio';
import { WebSocketServer } from 'ws';
import { Claude } from './brain.js';
import { Call } from './call.js';
import { readConfig } from './config.js';
import { GREETING, LINES } from './persona.js';
import { CardStore } from './scorecard.js';
import { Understudy } from './understudy.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const RECONNECT_GRACE_MS = 60_000;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.wav': 'audio/wav', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
};
// The only files outside public/ that the page may load.
const VENDOR = {
  '/vendor/three.js': 'node_modules/three/build/three.module.js',
  '/vendor/three.core.js': 'node_modules/three/build/three.core.js',
  '/vendor/RoundedBoxGeometry.js': 'node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js',
  '/vendor/courier-400.woff2': 'node_modules/@fontsource/courier-prime/files/courier-prime-latin-400-normal.woff2',
  '/vendor/courier-700.woff2': 'node_modules/@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff2',
  '/vendor/barlow-600.woff2': 'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2',
  '/vendor/barlow-800.woff2': 'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2',
};

const same = (a, b) => {
  const [x, y] = [a, b].map((v) => createHash('sha256').update(String(v)).digest());
  return timingSafeEqual(x, y);
};

/** So many per window, per key. Keys are hashed, so no phone number or address is kept. */
function limiter(limit, windowMs) {
  const salt = randomBytes(16);
  const seen = new Map();
  return (key) => {
    const now = Date.now();
    for (const [k, v] of seen) if (v.until <= now) seen.delete(k);
    const id = createHmac('sha256', salt).update(String(key)).digest('base64');
    const entry = seen.get(id) ?? { count: 0, until: now + windowMs };
    entry.count += 1;
    seen.set(id, entry);
    return entry.count <= limit;
  };
}

export function createApp(config, { brain, log = (entry) => console.log(JSON.stringify(entry)) } = {}) {
  brain ??= config.understudy ? new Understudy() : new Claude(config);
  const cards = new CardStore({ ttlMs: config.cardTtlMs });
  const calls = new Map();                                   // sessionId → { call, socket }
  const watchers = new Set();
  const ticketKey = randomBytes(32);
  const ticketFor = (callSid) => createHmac('sha256', ticketKey).update(callSid).digest('hex');
  const callerAllowed = limiter(config.callsPerCaller, 24 * 3600_000);
  const lookupAllowed = limiter(20, 60_000);

  // ---------- pages ----------

  const send = (res, status, type, body, headers = {}) => {
    res.writeHead(status, {
      'content-type': type,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      ...headers,
    });
    res.end(body);
  };
  const json = (res, status, body) => send(res, status, TYPES['.js'].replace('text/javascript', 'application/json'), JSON.stringify(body), { 'cache-control': 'no-store' });

  async function file(res, path, maxAge) {
    try {
      const body = await readFile(path);
      const headers = { 'cache-control': `public, max-age=${maxAge}` };
      if (path.endsWith('.html')) {
        headers['content-security-policy'] = "default-src 'self'; script-src 'self' 'sha256-IMPORTMAP'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
          .replace('IMPORTMAP', createHash('sha256').update(body.toString().match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1] ?? '').digest('base64'));
      }
      send(res, 200, TYPES[extname(path)] ?? 'application/octet-stream', body, headers);
    } catch {
      send(res, 404, 'text/plain; charset=utf-8', 'Not found');
    }
  }

  // ---------- Twilio webhooks ----------

  async function form(req) {
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 64_000) throw new Error('body too large');
    }
    return Object.fromEntries(new URLSearchParams(body));
  }

  const fromTwilio = (req, params) => Boolean(config.twilioAuthToken && config.publicUrl)
    && twilio.validateRequest(config.twilioAuthToken, req.headers['x-twilio-signature'] ?? '', `${config.publicUrl}${req.url}`, params);

  const xml = (res, twiml) => send(res, 200, 'text/xml; charset=utf-8', twiml.toString());

  /** Somebody rang the number. */
  function answer(res, params) {
    const twiml = new twilio.twiml.VoiceResponse();
    if (calls.size >= config.maxCalls) twiml.say(LINES.busy);
    else if (!callerAllowed(params.From ?? 'unknown')) twiml.say(LINES.tooMany);
    else {
      const relay = twiml.connect({ action: `${config.publicUrl}/after` }).conversationRelay({
        url: `${config.publicUrl.replace(/^http/, 'ws')}/relay`,
        welcomeGreeting: GREETING,
        welcomeGreetingInterruptible: 'any',
        language: 'en-US',
        ...(config.ttsProvider && { ttsProvider: config.ttsProvider }),
        ...(config.ttsVoice && { voice: config.ttsVoice }),
        interruptible: 'any',
        interruptSensitivity: 'medium',
        ignoreBackchannel: true,                // "mm-hm" is not an interruption
        turnDetection: true,                    // decide by meaning, not only silence: people pause to think
        includeInPrompt: 'turn-state',
        partialPrompts: true,                   // so we know that a long answer is still going
        dtmfDetection: true,
        applicationReconnect: true,
        hints: 'co-op, résumé, Mr. Goose, Pond and Associates',
      });
      relay.parameter({ name: 'ticket', value: ticketFor(params.CallSid ?? '') });
    }
    xml(res, twiml);
  }

  /** The relay has closed. Without our goodbye, something broke, so do not just drop the line. */
  function after(res, params) {
    const twiml = new twilio.twiml.VoiceResponse();
    if (!params.HandoffData) twiml.say('The goose has left the office. Please call again.');
    twiml.hangup();
    xml(res, twiml);
  }

  const http = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      if (req.method === 'POST' && (path === '/voice' || path === '/after')) {
        const params = await form(req);
        if (!fromTwilio(req, params)) return send(res, 403, 'text/plain; charset=utf-8', 'Not from Twilio');
        return path === '/voice' ? answer(res, params) : after(res, params);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain; charset=utf-8', 'Method not allowed');
      if (path === '/health') return json(res, 200, { ok: true, calls: calls.size });
      if (path === '/api/line') {
        return json(res, 200, { phoneNumber: config.phoneNumber, simulator: config.simulator, ai: !brain.sample, cardHours: Math.round(config.cardTtlMs / 3600_000) });
      }
      const card = path.match(/^\/api\/card\/(\d{6})$/);
      if (card) {
        const from = req.headers['fly-client-ip'] ?? req.headers['x-forwarded-for']?.split(',').at(-1).trim() ?? req.socket.remoteAddress;
        if (!lookupAllowed(from)) return json(res, 429, { error: 'slow down' });
        const found = cards.get(card[1]);
        return found ? json(res, 200, found) : json(res, 404, { error: 'not found' });
      }
      if (VENDOR[path]) return file(res, join(ROOT, VENDOR[path]), 86_400);
      const wanted = normalize(path === '/' ? '/index.html' : path);
      if (wanted.includes('..') || !TYPES[extname(wanted)]) return send(res, 404, 'text/plain; charset=utf-8', 'Not found');
      return file(res, join(ROOT, 'public', wanted), 300);
    } catch (error) {
      log({ httpError: error.message });
      if (!res.headersSent) send(res, 400, 'text/plain; charset=utf-8', 'Bad request');
      return undefined;
    }
  });

  // ---------- sockets ----------

  const wss = new WebSocketServer({ noServer: true, maxPayload: 128 * 1024 });

  http.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://localhost');
    const refuse = (status) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    const sameSite = () => { try { return new URL(req.headers.origin).host === req.headers.host; } catch { return !req.headers.origin; } };
    if (url.pathname === '/relay') return wss.handleUpgrade(req, socket, head, (ws) => relay(ws, false));
    if (url.pathname === '/practice') {
      if (!config.simulator || !sameSite()) return refuse('403 Forbidden');
      return wss.handleUpgrade(req, socket, head, (ws) => relay(ws, true));
    }
    if (url.pathname === '/watch') {
      if (!config.watchKey || !sameSite() || !same(url.searchParams.get('key') ?? '', config.watchKey)) return refuse('403 Forbidden');
      return wss.handleUpgrade(req, socket, head, (ws) => {
        watchers.add(ws);
        ws.on('close', () => watchers.delete(ws));
        ws.on('error', () => ws.close());
      });
    }
    return refuse('404 Not Found');
  });

  /** One caller. `practice` means a browser is playing the part of Twilio. */
  function relay(ws, practice) {
    let entry = null;
    const noSetup = setTimeout(() => ws.close(1008, 'no setup'), 10_000);

    ws.on('message', (data) => {
      let message;
      try { message = JSON.parse(data); } catch { return; }
      if (entry) return entry.call.handle(message);
      if (message?.type !== 'setup') return ws.close(1008, 'setup first');
      clearTimeout(noSetup);
      const { sessionId, callSid = '', customParameters } = message;
      if (!practice && !same(customParameters?.ticket ?? '', ticketFor(callSid))) return ws.close(1008, 'no ticket');
      entry = practice ? null : calls.get(sessionId);
      if (entry) {
        clearTimeout(entry.gone);
        entry.socket = ws;
      } else {
        if (calls.size >= config.maxCalls) return ws.close(1013, 'busy');
        entry = open(practice ? randomBytes(8).toString('hex') : sessionId, ws, practice);
      }
      return entry.call.handle(message);
    });

    ws.on('close', () => {
      clearTimeout(noSetup);
      if (!entry || entry.socket !== ws) return;
      // A dropped socket is not a dropped call: Twilio comes back with the same session.
      if (practice || entry.call.ended) entry.call.close();
      else entry.gone = setTimeout(() => entry.call.close('lost the line'), RECONNECT_GRACE_MS);
    });
    ws.on('error', () => ws.close());
  }

  function open(id, socket, practice) {
    const entry = { socket, gone: null, call: null };
    const name = randomBytes(3).toString('hex');             // for logs: says nothing about who called
    const toSocket = (message) => { if (entry.socket.readyState === 1) entry.socket.send(JSON.stringify(message)); };
    entry.call = new Call({
      config, brain, cards,
      send: toSocket,
      log: (line) => log({ call: name, ...line }),
      onEvent: (event) => {
        if (event.type === 'ended') { calls.delete(id); clearTimeout(entry.gone); }
        const packed = { ...event, call: name };
        if (practice) toSocket({ type: 'x-event', event: packed });
        for (const ws of watchers) if (ws.readyState === 1) ws.send(JSON.stringify(packed));
      },
    });
    calls.set(id, entry);
    return entry;
  }

  return {
    http, cards, calls,
    async close() {
      for (const { call, socket } of [...calls.values()]) { call.close('server stopped'); socket.close(1012); }
      for (const ws of wss.clients) ws.terminate();
      await new Promise((resolve) => { http.close(resolve); http.closeAllConnections(); });
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const config = readConfig();
  const app = createApp(config);
  app.http.listen(config.port, () => {
    console.log(`Mr. Goose is at his desk: http://localhost:${config.port}`);
    if (config.understudy) console.log('UNDERSTUDY=1: scripted lines, no AI.');
    if (!config.twilioAuthToken || !config.publicUrl) console.log('No Twilio settings yet, so real calls are refused. See README.');
    if (config.simulator) console.log('SIMULATOR=1: anyone who can open this page can start a call. Local use only.');
  });
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => app.close().then(() => process.exit(0)));
}
