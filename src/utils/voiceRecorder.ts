export type RecorderErrorCode =
  | 'unsupported' // no mic API or MediaRecorder (old browser / insecure page)
  | 'denied' // user or browser blocked the microphone
  | 'no-device' // no microphone found
  | 'busy' // mic in use by another app
  | 'failed';

export class RecorderError extends Error {
  constructor(public code: RecorderErrorCode, message?: string) {
    super(message ?? code);
  }
}

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4', // Safari / iOS
  'audio/ogg;codecs=opus',
];

export function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

export function isRecordingSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export interface VoiceSession {
  /** Starts capturing. Resolves once the recorder is running. */
  start: () => void;
  /** Stops and returns the audio. Safe to call twice. */
  stop: () => Promise<{ blob: Blob; mime: string }>;
  /** Releases the microphone without keeping anything. */
  discard: () => void;
  /** 0..1 live input level, for the on-screen meter. */
  getLevel: () => number;
  /** Highest level seen so far: tells the UI whether the mic is picking up anything. */
  getPeak: () => number;
  /** Called if the mic disappears mid-take (unplugged, OS revoked, call came in). */
  onTrackEnded: (cb: () => void) => void;
}

/**
 * Opens the microphone (this is where the permission prompt appears, so call it
 * from a tap handler BEFORE any countdown starts).
 */
export async function openMicrophone(): Promise<VoiceSession> {
  if (!isRecordingSupported()) throw new RecorderError('unsupported');

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (e) {
    const name = (e as { name?: string })?.name ?? '';
    if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError')
      throw new RecorderError('denied');
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError')
      throw new RecorderError('no-device');
    if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError')
      throw new RecorderError('busy');
    throw new RecorderError('failed', String(e));
  }

  const mime = pickMimeType();
  let recorder: MediaRecorder;
  try {
    recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    throw new RecorderError('failed', String(e));
  }

  // Level meter (best effort: recording works even if Web Audio is missing)
  let ctx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  const buf = new Uint8Array(1024);
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      ctx = new Ctor();
      void ctx.resume?.();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
    }
  } catch {
    ctx = null;
    analyser = null;
  }

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  let peak = 0;
  const level = () => {
    if (!analyser) return 0;
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buf.length);
    if (rms > peak) peak = rms;
    return Math.min(1, rms * 4);
  };

  const release = () => {
    stream.getTracks().forEach((t) => t.stop());
    void ctx?.close().catch(() => {});
    ctx = null;
  };

  let stopping: Promise<{ blob: Blob; mime: string }> | null = null;

  return {
    start: () => recorder.start(250),
    stop: () => {
      if (stopping) return stopping;
      stopping = new Promise((resolve) => {
        const finish = () => {
          const type = recorder.mimeType || mime || 'audio/webm';
          release();
          resolve({ blob: new Blob(chunks, { type }), mime: type });
        };
        if (recorder.state === 'inactive') return finish();
        recorder.onstop = finish;
        try {
          recorder.stop();
        } catch {
          finish();
        }
      });
      return stopping;
    },
    discard: () => {
      try {
        if (recorder.state !== 'inactive') {
          recorder.onstop = null;
          recorder.stop();
        }
      } catch {
        // Ignore
      }
      release();
    },
    getLevel: level,
    getPeak: () => peak,
    onTrackEnded: (cb) => stream.getAudioTracks().forEach((t) => t.addEventListener('ended', cb)),
  };
}
