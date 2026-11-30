import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { TranscribeApi } from './transcribe-api';

describe('TranscribeApi', () => {
  let service: TranscribeApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TranscribeApi);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
