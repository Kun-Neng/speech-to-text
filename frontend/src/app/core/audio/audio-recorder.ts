import { Injectable, signal } from '@angular/core';

/** 包裝 MediaRecorder：只負責麥克風錄音，輸出瀏覽器原生格式（通常是 webm/opus） */
@Injectable({
  providedIn: 'root',
})
export class AudioRecorder {
  private recorder?: MediaRecorder;
  private chunks: Blob[] = [];

  readonly isRecording = signal(false);

  async start(): Promise<void> {
    if (this.recorder) {
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.chunks = [];
    this.recorder = new MediaRecorder(stream);
    this.recorder.ondataavailable = (event) => {
      if (event.data.size) {
        this.chunks.push(event.data);
      }
    };

    this.recorder.start();

    this.isRecording.set(true);
  }

  /** 停止錄音並回傳整段音訊 */
  async stop(): Promise<Blob | null> {
    const rec = this.recorder;
    if (!rec) {
      return null;
    }

    await new Promise<void>((resolve) => {
      // 麥克風中途斷線（如藍牙耳機切換模式）時 MediaRecorder 會自己停止，此時不會再觸發 onstop
      if (rec.state === 'inactive') {
        return resolve();
      }
      rec.onstop = () => resolve();
      rec.stop();
    });
    rec.stream.getTracks().forEach((t) => t.stop());

    this.recorder = undefined;

    this.isRecording.set(false);

    return new Blob(this.chunks, { type: rec.mimeType });
  }
}
