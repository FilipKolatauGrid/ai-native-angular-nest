import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  {
    path: 'login',
    loadComponent: () =>
      import('./login/login.component').then((m) => m.LoginComponent),
  },
  // Example protected route — uncomment when dashboard is built:
  // {
  //   path: 'dashboard',
  //   loadComponent: () =>
  //     import('./dashboard/dashboard.component').then(
  //       (m) => m.DashboardComponent
  //     ),
  //   canActivate: [authGuard],
  // },
];
