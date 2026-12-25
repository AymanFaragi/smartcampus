import { Routes } from '@angular/router';

import { authGuard, guestGuard, roleGuard } from './core/auth/guards';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [guestGuard],
    title: 'SmartCampus',
    loadComponent: () => import('./pages/landing/landing').then((m) => m.Landing),
  },
  {
    path: 'connexion',
    canActivate: [guestGuard],
    title: 'Connexion · SmartCampus',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: 'tableau-de-bord',
        title: 'Tableau de bord · SmartCampus',
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'salles',
        title: 'Salles · SmartCampus',
        loadComponent: () => import('./pages/rooms/rooms').then((m) => m.Rooms),
      },
      {
        path: 'salles/:id',
        title: 'Salle · SmartCampus',
        loadComponent: () => import('./pages/room-detail/room-detail').then((m) => m.RoomDetail),
      },
      {
        path: 'reserver',
        title: 'Réserver · SmartCampus',
        loadComponent: () => import('./pages/book/book').then((m) => m.BookRoom),
      },
      {
        path: 'mes-reservations',
        title: 'Mes réservations · SmartCampus',
        loadComponent: () => import('./pages/my-bookings/my-bookings').then((m) => m.MyBookings),
      },
      {
        path: 'signalements/nouveau',
        title: 'Signaler un problème · SmartCampus',
        loadComponent: () =>
          import('./pages/report-incident/report-incident').then((m) => m.ReportIncident),
      },
      {
        path: 'signalements',
        title: 'Mes signalements · SmartCampus',
        loadComponent: () => import('./pages/my-incidents/my-incidents').then((m) => m.MyIncidents),
      },
      {
        path: 'profil',
        title: 'Mon profil · SmartCampus',
        loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
      },
      {
        path: 'admin',
        canActivate: [roleGuard('ADMIN')],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'salles' },
          {
            path: 'salles',
            title: 'Administration · Salles · SmartCampus',
            loadComponent: () =>
              import('./pages/admin-rooms/admin-rooms').then((m) => m.AdminRooms),
          },
          {
            path: 'reservations',
            title: 'Administration · Réservations · SmartCampus',
            loadComponent: () =>
              import('./pages/admin-bookings/admin-bookings').then((m) => m.AdminBookings),
          },
          {
            path: 'signalements',
            title: 'Administration · Signalements · SmartCampus',
            loadComponent: () =>
              import('./pages/admin-incidents/admin-incidents').then((m) => m.AdminIncidents),
          },
          {
            path: 'comptes',
            title: 'Administration · Comptes · SmartCampus',
            loadComponent: () =>
              import('./pages/admin-accounts/admin-accounts').then((m) => m.AdminAccounts),
          },
          {
            path: 'securite',
            title: 'Administration · Journal de sécurité · SmartCampus',
            loadComponent: () =>
              import('./pages/admin-security/admin-security').then((m) => m.AdminSecurity),
          },
        ],
      },
      {
        path: 'acces-refuse',
        title: 'Accès refusé · SmartCampus',
        loadComponent: () => import('./pages/forbidden/forbidden').then((m) => m.Forbidden),
      },
    ],
  },
  {
    path: '**',
    title: 'Page introuvable · SmartCampus',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
