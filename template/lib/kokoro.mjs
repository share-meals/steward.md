/**
 * The voice: Kokoro-82M, through kokoro-js, on your own machine.
 *
 * Free, offline after the first run, and Apache-2.0 for both the code
 * and the weights. What decided it is that it's repeatable: the same
 * text gives the same audio, to the sample, on every run with no seed.
 * The clip lengths are the pipeline's clock (the recording holds each
 * step for its clip, and the render places each clip against the
 * recording), so a voice that varied from run to run would put the
 * picture and the speech out of step.
 *
 * Options, under `adapters.voice` in steward.yaml:
 *
 *   voice       a Kokoro voice id (default af_heart)
 *   speed       1 is the model's own pace
 *   dtype       q8 (92 MB) or fp32 (326 MB); changes the audio
 *   modelCache  where the model is kept (default ~/.cache/steward-md/models)
 *
 * Any voice must export `name`, `config`, and `synthesize(text, outPath)`,
 * where `config` holds everything that changes the audio, because the
 * clip cache keys on it.
 */
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

/**
 * Kokoro's context, in tokens. kokoro-js cuts anything longer off
 * without a word, which would leave captions claiming words the audio
 * never says, so a sentence over it is refused instead.
 */
const TOKEN_LIMIT = 510;

/** Silence between sentences: long enough to hear as a breath. */
const INTER_SENTENCE_MS = 120;

/** Below this counts as silence when trimming between sentences. */
const SILENCE_FLOOR = 1e-3;

export function createVoice(options = {}, root = process.cwd()) {
  const voice = options.voice ?? 'af_heart';
  const speed = Number(options.speed ?? 1);
  const dtype = options.dtype ?? 'q8';
  const cacheDir = (options.modelCache ?? path.join(os.homedir(), '.cache', 'steward-md', 'models'))
    .replace(/^~(?=\/)/, os.homedir());
  // espeak-ng's accent: Kokoro's `b` voices are British.
  const language = voice.startsWith('b') ? 'en-gb' : 'en-us';
  const require = createRequire(path.join(root, 'package.json'));
  // Resolved from your project, wherever this file sits.
  const load = async (pkg) => require(pkg);

  let loading = null;
  function model() {
    loading ??= (async () => {
      const { KokoroTTS, env } = await load('kokoro-js');
      // Read when the model is fetched, so it has to be set first.
      env.cacheDir = cacheDir;
      try {
        return await KokoroTTS.from_pretrained(MODEL_ID, { dtype, device: 'cpu' });
      } catch (err) {
        throw new Error(
          `Couldn't load ${MODEL_ID} (${dtype}) from ${cacheDir}.\n` +
            'The first run downloads it, about 92 MB with no resume. If that was ' +
            'interrupted, delete the folder and try again.',
          { cause: err },
        );
      }
    })();
    return loading;
  }

  /** Splits on sentences, and refuses a sentence Kokoro would cut short. */
  async function sentences(text) {
    const { phonemize } = await load('phonemizer');
    const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
    for (const s of parts) {
      const tokens = (await phonemize(s, language)).join(' ').length + 2;
      if (tokens > TOKEN_LIMIT) {
        throw new Error(
          `This sentence comes to ${tokens} tokens, over Kokoro's ${TOKEN_LIMIT}. ` +
            `It would be cut off, so split it in the journey:\n  ${s}`,
        );
      }
    }
    return parts;
  }

  /** First and last sample above the noise floor. */
  function speechBounds(samples) {
    let lead = 0;
    while (lead < samples.length && Math.abs(samples[lead]) < SILENCE_FLOOR) lead += 1;
    let tail = samples.length - 1;
    while (tail > lead && Math.abs(samples[tail]) < SILENCE_FLOOR) tail -= 1;
    return [lead, tail + 1];
  }

  /**
   * One clip, spoken a sentence at a time. Kokoro pads each call with
   * about 0.3 s before and 0.45 s after, so the pads between sentences
   * are trimmed and replaced with a fixed breath; the clip keeps the
   * lead-in of its first sentence and the tail of its last.
   */
  async function speak(text) {
    const tts = await model();
    const parts = [];
    let rate = 24000;
    for (const sentence of await sentences(text)) {
      const audio = await tts.generate(sentence, { voice, speed });
      rate = audio.sampling_rate;
      parts.push(audio.audio);
    }
    const trimmed = parts.map((p, i) => {
      const [lead, end] = speechBounds(p);
      return p.subarray(i === 0 ? 0 : lead, i === parts.length - 1 ? p.length : end);
    });
    const gap = Math.round((INTER_SENTENCE_MS / 1000) * rate);
    const merged = new Float32Array(
      trimmed.reduce((n, p) => n + p.length, 0) + gap * (trimmed.length - 1),
    );
    let at = 0;
    for (const [i, p] of trimmed.entries()) {
      merged.set(p, at);
      at += p.length + (i < trimmed.length - 1 ? gap : 0);
    }
    return { merged, rate };
  }

  async function synthesize(text, outPath) {
    const { merged, rate } = await speak(text);
    await new Promise((resolve, reject) => {
      const ff = spawn('ffmpeg', [
        '-y', '-loglevel', 'error',
        '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0',
        '-c:a', 'aac', '-b:a', '128k',
        outPath,
      ]);
      let stderr = '';
      ff.stderr.on('data', (d) => { stderr += d; });
      ff.on('error', reject);
      ff.on('close', (code) => (code === 0
        ? resolve()
        : reject(new Error(`ffmpeg exited ${code}: ${stderr.trim()}`))));
      ff.stdin.on('error', reject);
      ff.stdin.end(Buffer.from(merged.buffer, merged.byteOffset, merged.byteLength));
    });
  }

  return {
    name: 'kokoro',
    config: { model: MODEL_ID, voice, speed, dtype },
    synthesize,
  };
}
