const synth: SpeechSynthesis | undefined = window.speechSynthesis;

function germanVoice(): SpeechSynthesisVoice | undefined {
  const de = synth?.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('de')) ?? [];
  const score = (v: SpeechSynthesisVoice) =>
    (v.localService ? 2 : 0) + (v.lang.replace('_', '-') === 'de-DE' ? 1 : 0);
  return de.sort((a, b) => score(b) - score(a))[0];
}

/** Calls back whenever the voice list changes (Android loads it late). */
export function watchVoice(update: (found: boolean) => void): void {
  const check = () => update(!!germanVoice());
  synth?.addEventListener?.('voiceschanged', check);
  setTimeout(check, 1500);
}

export function speak(texts: string | string[], rate = 0.95): void {
  if (!synth) return;
  synth.cancel();
  const voice = germanVoice();
  for (const text of [texts].flat().filter(Boolean)) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    if (voice) u.voice = voice;
    u.rate = rate;
    synth.speak(u);
  }
}

export const hush = () => synth?.cancel();
