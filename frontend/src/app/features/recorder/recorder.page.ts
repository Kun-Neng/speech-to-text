import { Component, inject, signal } from '@angular/core';

import { DEFAULT_LANG, SpeechToText } from '../../core/speech/speech-to-text';

@Component({
  selector: 'app-recorder',
  imports: [],
  templateUrl: './recorder.page.html',
  styleUrl: './recorder.page.scss',
})
export class RecorderPage {
  protected readonly stt = inject(SpeechToText);

  protected readonly languages = ['Traditional Chinese', 'English', 'Japanese'];
  protected readonly lang = signal(DEFAULT_LANG);

  protected toggle(): void {
    if (this.stt.status() === 'recording') void this.stt.stop(this.lang());
    else void this.stt.start();
  }

  protected onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void this.stt.transcribeBlob(file, this.lang());
    input.value = '';
  }
}
