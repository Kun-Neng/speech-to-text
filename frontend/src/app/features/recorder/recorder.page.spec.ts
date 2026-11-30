import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RecorderPage } from './recorder.page';

describe('RecorderPage', () => {
  let component: RecorderPage;
  let fixture: ComponentFixture<RecorderPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecorderPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(RecorderPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
