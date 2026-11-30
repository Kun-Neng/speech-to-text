// 純函式：音訊解碼、重新取樣、WAV 編碼、切段（不依賴 Angular，方便單元測試）

/** Gemma 4 音訊輸入建議取樣率 */
export const TARGET_SAMPLE_RATE = 16_000;

/** Gemma 4 單段音訊上限 30 秒，留點餘裕 */
export const MAX_CHUNK_SECONDS = 28;

/** 解碼任意瀏覽器支援的格式（webm/opus、mp3…），重新取樣為 16kHz 單聲道 Float32 */
export async function decodeToMono16k(blob: Blob): Promise<Float32Array> {
  const ctx = new AudioContext();

  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const offline = new OfflineAudioContext(
      1,
      Math.ceil(decoded.duration * TARGET_SAMPLE_RATE),
      TARGET_SAMPLE_RATE,
    );
    const source = offline.createBufferSource();
    source.buffer = decoded; // 多聲道會在連到單聲道目的地時自動混音（downmix）
    source.connect(offline.destination);
    source.start();

    return (await offline.startRendering()).getChannelData(0);
  } finally {
    await ctx.close();
  }
}

/** 將 PCM 依秒數切段 */
export function splitPcm(
  pcm: Float32Array,
  chunkSeconds = MAX_CHUNK_SECONDS,
  sampleRate = TARGET_SAMPLE_RATE,
): Float32Array[] {
  const step = chunkSeconds * sampleRate;
  const out: Float32Array[] = [];
  for (let i = 0; i < pcm.length; i += step) {
    out.push(pcm.subarray(i, i + step));
  }
  return out;
}

/** Float32 [-1,1] → 16-bit PCM mono WAV */
export function encodeWav(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buffer);
  const str = (o: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));

  str(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true); // fmt chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); // byte rate
  v.setUint16(32, 2, true); // block align
  v.setUint16(34, 16, true); // bits per sample
  str(36, 'data');
  v.setUint32(40, samples.length * 2, true);

  samples.forEach((s, i) => {
    const x = Math.max(-1, Math.min(1, s));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  });

  return new Blob([buffer], { type: 'audio/wav' });
}
