import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/recorder/recorder.page').then((m) => m.RecorderPage),
  },
  { path: '**', redirectTo: '' },
];
