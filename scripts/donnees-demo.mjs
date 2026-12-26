// Prépare les réservations et les signalements de la démonstration, à travers la gateway.
//
//   node scripts/donnees-demo.mjs                      présentation aujourd'hui
//   node scripts/donnees-demo.mjs --date 2027-01-15    présentation un autre jour
//   node scripts/donnees-demo.mjs --reinitialiser      annule d'abord les réservations à venir
//                                                      des deux comptes de démonstration
//
// Variables : GATEWAY_URL (http://localhost:8081 par défaut), MOT_DE_PASSE_ETUDIANT,
// MOT_DE_PASSE_ENSEIGNANT et MOT_DE_PASSE_ADMIN.
// Le script peut être relancé : ce qui existe déjà n'est pas recréé.

import { parseArgs } from 'node:util';

const GATEWAY = (process.env.GATEWAY_URL ?? 'http://localhost:8081').replace(/\/$/, '');
const { values: options } = parseArgs({
  options: { date: { type: 'string' }, reinitialiser: { type: 'boolean', default: false } },
});

/** jour : 0 = jour de la présentation, 1 = jour ouvré suivant, etc. */
const RESERVATIONS = [
  { par: 'enseignant', salle: 'AMPHI-1', jour: 0, start: '10:00', end: '12:00', attendees: 150, purpose: 'Cours d’algorithmique' },
  { par: 'enseignant', salle: 'A-101', jour: 0, start: '14:00', end: '16:00', attendees: 35, purpose: 'TD de bases de données' },
  { par: 'etudiant', salle: 'A-204', jour: 0, start: '16:00', end: '18:00', attendees: 6, purpose: 'Projet DevOps' },
  { par: 'enseignant', salle: 'C-104', jour: 1, start: '08:00', end: '10:00', attendees: 38, purpose: 'Cours de réseaux' },
  { par: 'etudiant', salle: 'B-204', jour: 1, start: '10:00', end: '11:30', attendees: 5, purpose: 'Réunion du club informatique' },
  // Salle désactivée pendant la démonstration : cette réservation est alors annulée.
  { par: 'enseignant', salle: 'C-011', jour: 2, start: '14:00', end: '17:00', attendees: 22, purpose: 'TP d’électronique' },
];

const SIGNALEMENTS = [
  { par: 'etudiant', salle: 'A-101', category: 'EQUIPEMENT', description: 'Le projecteur ne s’allume plus depuis ce matin.' },
  { par: 'etudiant', salle: 'B-101', category: 'CHAUFFAGE_CLIM', description: 'Le chauffage reste bloqué au maximum.' },
  {
    par: 'enseignant', salle: 'AMPHI-2', category: 'ELECTRICITE', description: 'La moitié des prises du premier rang ne fonctionne pas.',
    suite: { status: 'EN_COURS', priority: 'HAUTE' },
  },
  {
    par: 'etudiant', salle: 'C-104', category: 'PROPRETE', description: 'La poubelle déborde près de l’entrée.',
    suite: { status: 'RESOLU', comment: 'Salle nettoyée, merci pour le signalement.' },
  },
];

async function appeler(jeton, methode, chemin, corps) {
  const reponse = await fetch(GATEWAY + chemin, {
    method: methode,
    headers: {
      ...(jeton && { Authorization: `Bearer ${jeton}` }),
      ...(corps && { 'Content-Type': 'application/json' }),
    },
    body: corps && JSON.stringify(corps),
  });
  const texte = await reponse.text();
  let contenu = null;
  try {
    contenu = texte ? JSON.parse(texte) : null;
  } catch {
    // Réponse sans JSON (proxy, page d'erreur) : le code HTTP suffit.
  }
  return { ok: reponse.ok, code: reponse.status, contenu };
}

async function exiger(...arguments_) {
  const { ok, code, contenu } = await appeler(...arguments_);
  if (!ok) {
    throw new Error(`${arguments_[1]} ${arguments_[2]} : ${code} ${contenu?.detail ?? ''}`);
  }
  return contenu;
}

async function connecter(compte) {
  const variable = `MOT_DE_PASSE_${compte.toUpperCase()}`;
  const password = process.env[variable];
  if (!password) {
    throw new Error(`Définir la variable ${variable}`);
  }
  const { token } = await exiger(null, 'POST', '/api/auth/login', { email: `${compte}@usms.ac.ma`, password });
  return token;
}

function jourDePresentation() {
  const texte = options.date ?? new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' });
  const date = new Date(`${texte}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texte) || Number.isNaN(date.getTime()) || iso(date) !== texte) {
    throw new Error(`Date invalide : ${texte} (format attendu : AAAA-MM-JJ)`);
  }
  return date;
}

const iso = (date) => date.toISOString().slice(0, 10);

/** Le campus est fermé le dimanche. */
function joursOuvres(debut, nombre) {
  const jours = [];
  for (const date = new Date(debut); jours.length < nombre; date.setUTCDate(date.getUTCDate() + 1)) {
    if (date.getUTCDay() !== 0) {
      jours.push(iso(date));
    }
  }
  return jours;
}

async function preparerReservations(jetons, salles, jours) {
  let refus = 0;
  for (const { par, salle, jour, ...creneau } of RESERVATIONS) {
    const date = jours[jour];
    const nom = `${salle} le ${date} de ${creneau.start} à ${creneau.end} (${par})`;
    const siennes = await exiger(jetons[par], 'GET', '/api/bookings/me');
    const existe = siennes.some(
      (r) => r.status === 'CONFIRMED' && r.roomCode === salle && r.date === date && r.start.startsWith(creneau.start),
    );
    if (existe) {
      console.log(`  déjà là   ${nom}`);
      continue;
    }
    const { ok, contenu, code } = await appeler(jetons[par], 'POST', '/api/bookings', {
      roomId: salles.get(salle), date, ...creneau,
    });
    if (!ok) {
      refus += 1;
    }
    console.log(ok ? `  créée     ${nom}` : `  REFUSÉE   ${nom} : ${contenu?.detail ?? code}`);
  }
  return refus;
}

async function preparerSignalements(jetons, salles) {
  let refus = 0;
  for (const { par, salle, suite, ...probleme } of SIGNALEMENTS) {
    const nom = `${salle} ${probleme.category} (${par})`;
    const siens = await exiger(jetons[par], 'GET', '/api/incidents/me');
    if (siens.some((s) => s.roomCode === salle && s.description === probleme.description)) {
      console.log(`  déjà là   ${nom}`);
      continue;
    }
    const { ok, contenu, code } = await appeler(jetons[par], 'POST', '/api/incidents', {
      roomId: salles.get(salle), ...probleme,
    });
    if (!ok) {
      refus += 1;
      console.log(`  REFUSÉ    ${nom} : ${contenu?.detail ?? code}`);
      continue;
    }
    if (suite) {
      await exiger(jetons.admin, 'PATCH', `/api/incidents/${contenu.id}`, suite);
    }
    console.log(`  créé      ${nom}`);
  }
  return refus;
}

async function annulerReservations(jetons) {
  for (const compte of ['etudiant', 'enseignant']) {
    const siennes = await exiger(jetons[compte], 'GET', '/api/bookings/me');
    for (const { id, status, roomCode, date, start } of siennes) {
      if (status !== 'CONFIRMED') {
        continue;
      }
      // 409 : la réservation a déjà commencé, on la laisse.
      const { ok } = await appeler(jetons[compte], 'POST', `/api/bookings/${id}/cancel`);
      if (ok) {
        console.log(`  annulée   ${roomCode} le ${date} à ${start} (${compte})`);
      }
    }
  }
}

async function main() {
  const jours = joursOuvres(jourDePresentation(), 3);
  const jetons = {};
  for (const compte of ['etudiant', 'enseignant', 'admin']) {
    jetons[compte] = await connecter(compte);
  }
  const { items } = await exiger(jetons.admin, 'GET', '/api/rooms?size=100');
  const salles = new Map(items.map((salle) => [salle.code, salle.id]));
  const absentes = [...RESERVATIONS, ...SIGNALEMENTS].map((d) => d.salle).filter((code) => !salles.has(code));
  if (absentes.length) {
    throw new Error(`Salles absentes ou désactivées : ${[...new Set(absentes)].join(', ')}`);
  }

  console.log(`Présentation du ${jours[0]} sur ${GATEWAY}`);
  if (options.reinitialiser) {
    console.log('Réinitialisation');
    await annulerReservations(jetons);
  }
  console.log('Réservations');
  let refus = await preparerReservations(jetons, salles, jours);
  console.log('Signalements');
  refus += await preparerSignalements(jetons, salles);
  if (refus) {
    console.error(`${refus} élément(s) refusé(s) : voir ci-dessus.`);
    process.exitCode = 1;
  }
}

main().catch((erreur) => {
  console.error(`Erreur : ${erreur.message}${erreur.cause ? ` (${erreur.cause.message || erreur.cause.code})` : ''}`);
  process.exitCode = 1;
});
