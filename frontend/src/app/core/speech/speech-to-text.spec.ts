import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SpeechToText } from './speech-to-text';

describe('SpeechToText', () => {
  let service: SpeechToText;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SpeechToText);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('空的錄音不送後端，並提示沒有錄到音訊', async () => {
    await service.transcribeBlob(new Blob([], { type: 'audio/webm' }));
    expect(service.status()).toBe('error');
    expect(service.error()).toContain('沒有錄到任何音訊');
  });
});
