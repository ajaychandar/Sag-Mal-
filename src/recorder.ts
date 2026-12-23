// Records in memory only; nothing is saved or sent.
let recorder: MediaRecorder | undefined;
let url: string | undefined;
let generation = 0;

export const canRecord = () => !!navigator.mediaDevices?.getUserMedia && 'MediaRecorder' in window;
export const isRecording = () => recorder?.state === 'recording';

export async function start(done: (url: string) => void): Promise<void> {
  discard();
  const mine = generation;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const release = () => stream.getTracks().forEach((t) => t.stop());
  if (mine !== generation) return release(); // the screen changed while asking
  const chunks: Blob[] = [];
  const r = new MediaRecorder(stream);
  r.ondataavailable = (e) => chunks.push(e.data);
  r.onstop = () => {
    release();
    if (mine !== generation) return;
    url = URL.createObjectURL(new Blob(chunks, { type: r.mimeType }));
    done(url);
  };
  recorder = r;
  r.start();
}

export function stop(): void {
  if (isRecording()) recorder!.stop();
}

export function discard(): void {
  generation++;
  stop();
  recorder = undefined;
  if (url) URL.revokeObjectURL(url);
  url = undefined;
}
