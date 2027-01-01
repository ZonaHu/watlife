import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { SYSTEM } from './persona.js';
import { MARKS, RawCard, SCORING } from './scorecard.js';

// If a safety check declines a turn, the API can answer with another model inside the same request.
const HAS_FALLBACKS = /^claude-(opus-5|sonnet-5-[56]|fable-5)/;
const fallbacksFor = (model) => (HAS_FALLBACKS.test(model)
  ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: /** @type {const} */ ('default') }
  : {});

export class Claude {
  constructor(config, client = new Anthropic({ timeout: 20_000, maxRetries: 1 })) {
    this.config = config;
    this.client = client;
  }

  /** One spoken turn. Text goes to onText as it is written. */
  async reply({ messages, signal, onText }) {
    const { model, effort } = this.config;
    const stream = this.client.beta.messages.stream({
      model,
      max_tokens: 4000,                         // a backstop. Length is set in the prompt
      output_config: { effort },
      cache_control: { type: 'ephemeral' },     // the call so far is re-read from cache each turn
      system: SYSTEM,
      messages,
      ...fallbacksFor(model),
    }, { signal });
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') onText(event.delta.text);
    }
    const message = await stream.finalMessage();
    return { refused: message.stop_reason === 'refusal', usage: message.usage };
  }

  /** The marks for the whole interview, or null if no usable card came back. */
  async score({ transcript, role, signal }) {
    const { model, scoreEffort } = this.config;
    const lines = transcript.map((l) => `${l.who === 'goose' ? 'MR. GOOSE' : 'CALLER'}: ${l.text}`).join('\n');
    const criteria = Object.entries(MARKS).map(([key, what]) => `- ${key}: ${what}`).join('\n');
    const message = await this.client.beta.messages.parse({
      model,
      max_tokens: 16_000,
      output_config: { effort: scoreEffort, format: betaZodOutputFormat(RawCard) },
      system: SCORING,
      messages: [{
        role: 'user',
        content: `Job: ${role}\n\nWhat to mark:\n${criteria}\n\n<transcript>\n${lines.replaceAll('</transcript>', '')}\n</transcript>`,
      }],
      ...fallbacksFor(model),
    }, { signal, timeout: 45_000 });
    return message.stop_reason === 'end_turn' ? message.parsed_output : null;
  }
}

export function describeError(error) {
  if (error?.name === 'CredentialsError') return 'Claude: no API key is set. See README';
  if (error instanceof Anthropic.AuthenticationError) return 'Claude: the API key was rejected';
  if (error instanceof Anthropic.RateLimitError) return 'Claude: rate limited';
  if (error instanceof Anthropic.BadRequestError) return `Claude: bad request: ${error.message}`;
  if (error instanceof Anthropic.APIConnectionError) return 'Claude: could not connect';
  if (error instanceof Anthropic.APIError) return `Claude: API error ${error.status}`;
  return `${error?.name ?? 'Error'}: ${error?.message ?? error}`;
}
