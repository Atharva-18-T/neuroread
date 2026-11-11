import {
  answerFromPassage,
  explainWord,
  generateQuestions,
  scoreReadability,
  simplificationResult,
  splitWordIntoSyllables,
  summariseText,
  type GeneratedQuestion,
  type Readability,
} from '@neuroread/shared';
import type { Env } from '../env.js';
import { AppError } from '../http/errors.js';

/**
 * The AI integration, behind one interface with two implementations.
 *
 * `mock` runs the rule-based functions in `shared`. It is not a development
 * stub — it is the default and the primary demo path, because a viva cannot
 * depend on a free API tier being up, and because it works with no key, no
 * network and no cost. It does real work: the simplifier measurably lowers the
 * reading grade.
 *
 * The HTTP implementation talks to whichever provider is configured. The key
 * never leaves this file's environment, and no passage text is ever logged.
 */

export interface SimplifyResult {
  simplifiedText: string;
  originalReadability: Readability;
  simplifiedReadability: Readability;
}

export interface AiProvider {
  readonly name: string;
  readonly model: string | null;
  simplify(text: string, targetGrade: number): Promise<SimplifyResult>;
  summarize(text: string, maxSentences: number): Promise<string>;
  explain(text: string, target: string): Promise<{ explanation: string; syllables?: string[] }>;
  ask(text: string, question: string): Promise<{ answer: string; groundedInPassage: boolean }>;
  generateQuestions(text: string, count: number): Promise<GeneratedQuestion[]>;
}

class MockProvider implements AiProvider {
  readonly name = 'mock';
  readonly model = null;

  simplify(text: string, targetGrade: number): Promise<SimplifyResult> {
    // A lower target means shorter sentences.
    const maxWords = Math.max(8, Math.round(targetGrade * 1.6));
    return Promise.resolve(simplificationResult(text, maxWords));
  }

  summarize(text: string, maxSentences: number): Promise<string> {
    return Promise.resolve(summariseText(text, maxSentences));
  }

  explain(text: string, target: string): Promise<{ explanation: string; syllables?: string[] }> {
    return Promise.resolve({
      explanation: explainWord(target, text),
      syllables: splitWordIntoSyllables(target.trim()),
    });
  }

  ask(text: string, question: string): Promise<{ answer: string; groundedInPassage: boolean }> {
    return Promise.resolve(answerFromPassage(question, text));
  }

  generateQuestions(text: string, count: number): Promise<GeneratedQuestion[]> {
    return Promise.resolve(generateQuestions(text, count));
  }
}

const SYSTEM_PROMPT =
  'You help someone with dyslexia read. Use short sentences and everyday words. ' +
  'Keep every fact from the original. Never add information. Reply with the text only, ' +
  'no preamble, no explanation of what you did.';

class HttpProvider implements AiProvider {
  readonly name: string;
  readonly model: string;
  private readonly apiKey: string;
  private readonly fallback = new MockProvider();

  constructor(name: string, model: string, apiKey: string) {
    this.name = name;
    this.model = model;
    this.apiKey = apiKey;
  }

  private endpoint(): string {
    switch (this.name) {
      case 'groq':
        return 'https://api.groq.com/openai/v1/chat/completions';
      case 'openai':
        return 'https://api.openai.com/v1/chat/completions';
      case 'gemini':
        return `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`;
      default:
        throw new AppError('INTERNAL', `Unknown AI provider "${this.name}".`);
    }
  }

  private async chat(prompt: string): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);

    try {
      const isGemini = this.name === 'gemini';
      const response = await fetch(this.endpoint(), {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(isGemini
            ? { 'x-goog-api-key': this.apiKey }
            : { Authorization: `Bearer ${this.apiKey}` }),
        },
        body: JSON.stringify(
          isGemini
            ? {
                systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
              }
            : {
                model: this.model,
                temperature: 0.2,
                messages: [
                  { role: 'system', content: SYSTEM_PROMPT },
                  { role: 'user', content: prompt },
                ],
              },
        ),
      });

      if (!response.ok) {
        // The provider's own error body may quote the passage back, so it is
        // never forwarded or logged — only the status.
        throw new AppError(
          'AI_PROVIDER_UNAVAILABLE',
          'The AI service did not answer. Try again, or carry on reading without it.',
          { status: response.status },
        );
      }

      const payload = (await response.json()) as Record<string, unknown>;
      const text = this.name === 'gemini' ? extractGemini(payload) : extractOpenAi(payload);

      if (!text) {
        throw new AppError('AI_PROVIDER_UNAVAILABLE', 'The AI service returned nothing usable.');
      }
      return text.trim();
    } catch (cause) {
      if (cause instanceof AppError) throw cause;
      throw new AppError(
        'AI_PROVIDER_UNAVAILABLE',
        'The AI service could not be reached. Try again, or carry on reading without it.',
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  async simplify(text: string, targetGrade: number): Promise<SimplifyResult> {
    const simplifiedText = await this.chat(
      `Rewrite this for a reader at about school grade ${targetGrade}.\n\n${text}`,
    );

    return {
      simplifiedText,
      // Both scores are measured here rather than taken on trust, so the
      // grade-level drop reported to the reader is of the text they actually
      // received, not of what the model was asked for.
      originalReadability: scoreReadability(text),
      simplifiedReadability: scoreReadability(simplifiedText),
    };
  }

  async summarize(text: string, maxSentences: number): Promise<string> {
    return this.chat(`Summarise this in at most ${maxSentences} short sentences.\n\n${text}`);
  }

  async explain(
    text: string,
    target: string,
  ): Promise<{ explanation: string; syllables?: string[] }> {
    const explanation = await this.chat(
      `Explain what "${target}" means in this passage, in one or two short sentences.\n\n${text}`,
    );
    return { explanation, syllables: splitWordIntoSyllables(target.trim()) };
  }

  async ask(
    text: string,
    question: string,
  ): Promise<{ answer: string; groundedInPassage: boolean }> {
    const answer = await this.chat(
      `Answer the question using only this passage. If the passage does not say, reply with ` +
        `exactly NOT_IN_PASSAGE.\n\nPassage:\n${text}\n\nQuestion: ${question}`,
    );

    if (answer.includes('NOT_IN_PASSAGE')) {
      return {
        answer: 'This passage does not say. Nothing in it covers that question.',
        groundedInPassage: false,
      };
    }
    return { answer, groundedInPassage: true };
  }

  async generateQuestions(text: string, count: number): Promise<GeneratedQuestion[]> {
    const raw = await this.chat(
      `Write ${count} multiple-choice comprehension questions about this passage. ` +
        `Reply with JSON only: an array of objects with "prompt" (string), "options" ` +
        `(array of 4 strings) and "correctIndex" (number).\n\n${text}`,
    );

    try {
      const parsed: unknown = JSON.parse(raw.replace(/^```(?:json)?|```$/g, '').trim());
      if (!Array.isArray(parsed)) throw new Error('not an array');

      const questions = parsed.filter(
        (item): item is GeneratedQuestion =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as GeneratedQuestion).prompt === 'string' &&
          Array.isArray((item as GeneratedQuestion).options) &&
          typeof (item as GeneratedQuestion).correctIndex === 'number',
      );

      if (questions.length === 0) throw new Error('no usable questions');
      return questions.slice(0, count);
    } catch {
      // A model that will not produce clean JSON should not break practice.
      // The generated-from-the-passage questions are good enough to stand in.
      return this.fallback.generateQuestions(text, count);
    }
  }
}

function extractOpenAi(payload: Record<string, unknown>): string | null {
  const choices = payload.choices as Array<{ message?: { content?: string } }> | undefined;
  return choices?.[0]?.message?.content ?? null;
}

function extractGemini(payload: Record<string, unknown>): string | null {
  const candidates = payload.candidates as
    | Array<{ content?: { parts?: Array<{ text?: string }> } }>
    | undefined;
  return candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

const DEFAULT_MODELS: Record<string, string> = {
  groq: 'llama-3.1-8b-instant',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-1.5-flash',
};

export function createProvider(config: Env): AiProvider {
  if (config.AI_PROVIDER === 'mock') return new MockProvider();

  const model = config.AI_MODEL.trim() || DEFAULT_MODELS[config.AI_PROVIDER] || '';
  return new HttpProvider(config.AI_PROVIDER, model, config.AI_API_KEY);
}
