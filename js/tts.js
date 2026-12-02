// Speech: recorded natural-voice clips first (audio/<key>.mp3, made by tools/make_audio.py),
// then the most natural voice the device has. Plus speech recognition helpers.
import { store } from './util.js';

// ---------------------------------------------------------------- recorded clips
let indexP = null;
function audioIndex() {
  indexP ||= fetch('audio/index.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).then((a) => new Set(a)).catch(() => new Set());
  return indexP;
}
/** Must match norm() in tools/make_audio.py. */
export function normKey(text) {
  return String(text).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
}
async function keyOf(text) {
  if (!globalThis.crypto?.subtle) return null; // needs https or localhost
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(normKey(text)));
  return Array.from(new Uint8Array(buf).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('');
}
const player = typeof Audio !== 'undefined' ? new Audio() : null;
if (player) player.preload = 'auto';
let speakToken = 0;

/** Warm the clip index early so the first tap plays instantly. */
export function preloadSpeech() { audioIndex(); }

// ---------------------------------------------------------------- device voices (fallback)
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voice = null;
function rank(v) {
  const n = v.name.toLowerCase();
  let s = 0;
  if (/natural|neural|online|enhanced|premium/.test(n)) s += 50;  // Edge "Online (Natural)", Apple "Enhanced/Premium"
  if (/en[-_]us/i.test(v.lang)) s += 10;
  if (/aria|jenny|guy|davis|andrew|brian|ava|emma|samantha|alex|daniel|evan/.test(n)) s += 8;
  if (/google/.test(n)) s -= 5;                                     // robotic on many systems
  if (/zira|david|mark|hazel|desktop/.test(n)) s -= 10;             // old Windows voices
  return s;
}
function pickVoice() {
  if (!synth) return null;
  const voices = synth.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
  const wanted = store.get('voice');
  return voices.find((v) => v.name === wanted) || voices.sort((a, b) => rank(b) - rank(a))[0] || null;
}
if (synth) { voice = pickVoice(); synth.addEventListener?.('voiceschanged', () => { voice = pickVoice(); }); }
export const canSpeak = () => !!(player || synth);
export function englishVoices() { return synth ? synth.getVoices().filter((v) => /^en[-_]/i.test(v.lang)).sort((a, b) => rank(b) - rank(a)) : []; }
export function setVoice(name) { store.set('voice', name); voice = pickVoice(); }
function deviceSpeak(text, rate, onend) {
  if (!synth) { onend && onend(); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(String(text).replace(/___/g, 'blank'));
  if (voice) u.voice = voice;
  u.lang = voice?.lang || 'en-US';
  u.rate = rate;
  if (onend) u.onend = onend;
  synth.speak(u);
}

/**
 * Speak text. rate: 0.9 = normal, lower = slower (recorded clips keep their pitch).
 * Returns a promise that resolves when it starts.
 */
export async function speak(text, { rate = 0.9, onend } = {}) {
  if (!text) return;
  const my = ++speakToken;
  stopSpeaking(true);
  const [idx, k] = await Promise.all([audioIndex(), keyOf(text)]);
  if (my !== speakToken) return; // a newer speak() started meanwhile
  if (player && k && idx.has(k)) {
    player.src = `audio/${k}.mp3`;
    player.playbackRate = Math.max(0.5, Math.min(1.25, rate / 0.9));
    player.preservesPitch = true;
    player.onended = onend || null;
    try { await player.play(); return; } catch { /* autoplay blocked or file missing: fall back */ }
  }
  deviceSpeak(text, rate, onend);
}
export function stopSpeaking(keepToken) {
  if (!keepToken) speakToken++;
  if (player) { player.onended = null; player.pause(); }
  if (synth) synth.cancel();
}
/** True when a recorded clip exists for this text. */
export async function hasRecording(text) { const [idx, k] = await Promise.all([audioIndex(), keyOf(text)]); return !!(k && idx.has(k)); }

// ---------------------------------------------------------------- listening (kept for future use)
const Rec = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
export const canListen = () => !!Rec;
export function listen({ timeoutMs = 7000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!Rec) return reject(new Error('unsupported'));
    const r = new Rec();
    r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 3;
    let done = false;
    const finish = (txt) => { if (!done) { done = true; try { r.stop(); } catch { /* */ } resolve(txt); } };
    r.onresult = (e) => finish(Array.from(e.results[0]).map((a) => a.transcript).join(' | '));
    r.onerror = (e) => { if (!done) { done = true; reject(new Error(e.error || 'error')); } };
    r.onend = () => finish('');
    setTimeout(() => finish(''), timeoutMs);
    r.start();
  });
}
export function speechMatch(target, heard) {
  const words = (s) => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
  const t = words(target); const got = new Set(words(heard));
  return t.length ? t.filter((w) => got.has(w)).length / t.length : 0;
}
