import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'confirm-email',
    loadComponent: () =>
      import('@features/auth/pages/confirm-email-page/confirm-email-page.component').then(
        (module) => module.ConfirmEmailPageComponent,
      ),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('@features/auth/pages/login-page/login-page.component').then(
        (module) => module.LoginPageComponent,
      ),
  },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' },
];
