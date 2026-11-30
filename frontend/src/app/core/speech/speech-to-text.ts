import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { toErrorMessage } from '../api/api-error';
import { TranscribeApi } from '../api/transcribe-api';
import { AudioRecorder } from '../audio/audio-recorder';
import { decodeToMono16k, encodeWav, splitPcm } from '../audio/wav';

export type SttStatus = 'idle' | 'recording' | 'transcribing' | 'error';

export const DEFAULT_LANG = 'Traditional Chinese';

/** 流程編排：錄音 → 轉 16kHz mono WAV → 切成 ≤28 秒片段 → 逐段送後端 */
@Injectable({
  providedIn: 'root',
})
export class SpeechToText {
  private readonly recorder = inject(AudioRecorder);
  private readonly api = inject(TranscribeApi);

  readonly status = signal<SttStatus>('idle');
  readonly segments = signal<string[]>([]);
  readonly error = signal<string | null>(null);
  readonly progress = signal<{ done: number; total: number } | null>(null);

  readonly transcript = computed(() => this.segments().join(''));
  readonly isBusy = computed(() => this.status() === 'recording' || this.status() === 'transcribing');

  async start(): Promise<void> {
    this.reset();

    try {
      await this.recorder.start();
      this.status.set('recording');
    } catch (e) {
      this.fail(e);
    }
  }

  async stop(lang = DEFAULT_LANG): Promise<void> {
    const blob = await this.recorder.stop();
    if (blob) {
      await this.transcribeBlob(blob, lang);
    }
  }

  /** 也可直接丟使用者上傳的音訊檔進來 */
  async transcribeBlob(blob: Blob, lang = DEFAULT_LANG): Promise<void> {
    if (this.status() !== 'recording') {
      this.reset();
    }

    this.status.set('transcribing');

    try {
      const chunks = splitPcm(await this.decode(blob));
      this.progress.set({ done: 0, total: chunks.length });
      for (const [i, chunk] of chunks.entries()) {
        const { text } = await firstValueFrom(
          this.api.transcribe(encodeWav(chunk), lang, `chunk-${i}.wav`),
        );
        this.segments.update((s) => [...s, text]); // 逐段更新，UI 會即時看到進度
        this.progress.set({ done: i + 1, total: chunks.length });
      }
      this.status.set('idle');
    } catch (e) {
      this.fail(e);
    }
  }

  /** 解碼並把失敗原因講清楚（空檔 vs. 解不開） */
  private async decode(blob: Blob): Promise<Float32Array> {
    if (blob.size === 0) {
      throw new Error('沒有錄到任何音訊：麥克風沒有送出聲音資料，請確認裝置正常後再錄一次。');
    }

    try {
      return await decodeToMono16k(blob);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'EncodingError') {
        throw new Error(
          `無法解碼音訊（${blob.type || '未知格式'}，${blob.size} bytes）：` +
            '錄音可能太短或中途中斷（藍牙耳機切換模式時常見）；上傳檔案則可能是瀏覽器不支援的格式。',
        );
      }
      throw e;
    }
  }

  private reset(): void {
    this.segments.set([]);
    this.error.set(null);
    this.progress.set(null);
  }

  private fail(e: unknown): void {
    console.error(e);
    this.error.set(toErrorMessage(e));
    this.status.set('error');
  }
}
