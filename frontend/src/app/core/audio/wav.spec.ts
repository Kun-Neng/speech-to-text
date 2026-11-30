import { encodeWav, splitPcm, TARGET_SAMPLE_RATE } from './wav';

describe('wav utils', () => {
  it('splitPcm 依秒數切段，最後一段為餘數', () => {
    const pcm = new Float32Array(TARGET_SAMPLE_RATE * 5); // 5 秒
    const chunks = splitPcm(pcm, 2);
    expect(chunks.map((c) => c.length)).toEqual([
      TARGET_SAMPLE_RATE * 2,
      TARGET_SAMPLE_RATE * 2,
      TARGET_SAMPLE_RATE,
    ]);
  });

  it('encodeWav 產生 44 bytes header + 16-bit 資料', () => {
    const blob = encodeWav(new Float32Array(100));
    expect(blob.size).toBe(44 + 200);
    expect(blob.type).toBe('audio/wav');
  });
});
