import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { TranscribeResponse } from './transcribe.model';

/** 後端 /api/transcribe 的 HTTP 客戶端 */
@Injectable({
  providedIn: 'root',
})
export class TranscribeApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  transcribe(wav: Blob, lang: string, filename = 'audio.wav'): Observable<TranscribeResponse> {
    const form = new FormData();
    form.append('audio', wav, filename);
    form.append('lang', lang);
    return this.http.post<TranscribeResponse>(`${this.baseUrl}/transcribe`, form);
  }
}
