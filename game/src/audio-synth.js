// audio-synth.js — every sound in Glass Harbor is synthesised live with
// WebAudio: paper snaps, lantern chimes, clash thumps, combo arpeggios
// and win/lose flourishes. No audio files, no network. M toggles mute;
// the context only starts after the player's first interaction.

let context = null;
let masterGain = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function ensureAudio() {
  if (context) {
    if (context.state === "suspended") context.resume();
    return context;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  context = new AudioCtor();
  masterGain = context.createGain();
  masterGain.gain.value = muted ? 0 : 0.5;
  masterGain.connect(context.destination);
  return context;
}

function tone(freq, startOffset, duration, type, volume, slideTo) {
  if (!context || muted) return;
  const t0 = context.currentTime + startOffset;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(masterGain);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

function noiseBurst(startOffset, duration, volume, filterFreq) {
  if (!context || muted) return;
  const t0 = context.currentTime + startOffset;
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq || 1800;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  source.connect(filter).connect(gain).connect(masterGain);
  source.start(t0);
}

export function soundClick() {
  tone(660, 0, 0.07, "triangle", 0.12);
}

export function soundDraw() {
  noiseBurst(0, 0.09, 0.10, 2600);
  noiseBurst(0.07, 0.08, 0.07, 3200);
}

export function soundPlayCard() {
  // Paper snap + a soft wooden thump as the card lands on the table.
  noiseBurst(0, 0.06, 0.22, 2400);
  tone(150, 0.02, 0.14, "sine", 0.28, 82);
  tone(523, 0.05, 0.10, "triangle", 0.08);
}

export function soundFoePlay() {
  noiseBurst(0, 0.06, 0.16, 1500);
  tone(196, 0.02, 0.16, "sine", 0.22, 110);
}

export function soundClash() {
  noiseBurst(0, 0.18, 0.30, 700);
  tone(98, 0, 0.30, "sine", 0.42, 55);
  tone(147, 0.04, 0.22, "triangle", 0.20, 73);
}

export function soundDamage() {
  tone(220, 0, 0.18, "sawtooth", 0.10, 110);
  noiseBurst(0, 0.10, 0.14, 900);
}

export function soundHeal() {
  tone(523, 0, 0.22, "sine", 0.14);
  tone(659, 0.09, 0.24, "sine", 0.14);
  tone(784, 0.18, 0.30, "sine", 0.12);
}

export function soundCombo() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((freq, i) => tone(freq, i * 0.07, 0.24, "triangle", 0.16));
}

export function soundCardDeath() {
  noiseBurst(0, 0.22, 0.18, 1100);
  tone(330, 0, 0.28, "triangle", 0.12, 165);
}

export function soundWin() {
  const notes = [392, 523, 659, 784, 1047, 1319];
  notes.forEach((freq, i) => {
    tone(freq, i * 0.11, 0.42, "triangle", 0.18);
    tone(freq / 2, i * 0.11, 0.42, "sine", 0.10);
  });
  noiseBurst(0.5, 0.4, 0.06, 4000);
}

export function soundLose() {
  const notes = [392, 330, 262, 196];
  notes.forEach((freq, i) => tone(freq, i * 0.16, 0.5, "sine", 0.18));
}

export function soundFlood() {
  noiseBurst(0, 0.7, 0.16, 420);
  tone(73, 0, 0.7, "sine", 0.24, 49);
}
