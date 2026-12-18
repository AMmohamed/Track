// Écrans, stockage local et alertes.
(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const { H, MIN, LIMITES } = Rules;
  const NOMS = { conduite: 'Conduite', pause: 'Pause', travail: 'Autre travail', repos: 'Repos' };

  // ---------- Stockage ----------
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem('track.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem('track.' + k, JSON.stringify(v)),
  };
  let log = store.get('log', []);
  let docs = store.get('docs', []);
  let notifiees = store.get('notifiees', {});
  const sauver = () => { store.set('log', log); store.set('docs', docs); store.set('notifiees', notifiees); };

  // Garde 3 semaines d'historique (suffisant pour le calcul sur 2 semaines).
  function purger() {
    const limite = Rules.lundi(Date.now()) - 14 * 24 * H;
    log = log.filter(a => a.end == null || a.end > limite);
    for (const k in notifiees) if (notifiees[k] < Date.now() - 30 * 24 * H) delete notifiees[k];
  }

  // ---------- Formats ----------
  const hm = ms => { const m = Math.max(0, Math.round(ms / MIN)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  const heure = ts => new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const jourHeure = ts => new Date(ts).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const aujourdhui = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dateFr = s => new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  // ---------- Navigation ----------
  $$('nav button').forEach(b => b.addEventListener('click', () => {
    $$('nav button').forEach(x => x.classList.toggle('sel', x === b));
    $$('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + b.dataset.s));
    window.scrollTo(0, 0);
  }));

  // ---------- Notifications ----------
  async function notifier(titre, texte, tag) {
    if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    try {
      const reg = await navigator.serviceWorker?.ready;
      if (reg) { await reg.showNotification(titre, { body: texte, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', vibrate: [300, 150, 300], renotify: true }); return true; }
      new Notification(titre, { body: texte, tag });
      return true;
    } catch (e) { return false; }
  }
  function majBoutonNotif() {
    const b = $('#btnNotif');
    if (!('Notification' in window)) { b.style.display = 'none'; return; }
    b.style.display = Notification.permission === 'granted' ? 'none' : '';
    b.textContent = Notification.permission === 'denied' ? '🔕 Alertes bloquées' : '🔔 Activer les alertes';
  }
  $('#btnNotif').addEventListener('click', async () => {
    if (Notification.permission === 'denied') { alert('Les alertes sont bloquées. Autorisez les notifications pour ce site dans les réglages de Chrome.'); return; }
    await Notification.requestPermission();
    majBoutonNotif();
    if (Notification.permission === 'granted') notifier('Alertes activées', 'Vous serez prévenu avant chaque pause obligatoire.', 'test');
  });

  // ---------- Chrono ----------
  function changerActivite(type) {
    const now = Date.now();
    const enCours = log.find(a => a.end == null);
    if (enCours) {
      if (enCours.type === type) return;
      enCours.end = now;
    }
    if (type) log.push({ type, start: now, end: null });
    purger(); sauver(); majChrono();
  }
  $$('.act').forEach(b => b.addEventListener('click', () => changerActivite(b.dataset.t)));
  $('#btnStop').addEventListener('click', () => changerActivite(null));
  $('#btnEffacer').addEventListener('click', () => {
    if (confirm('Effacer tout l\'historique des temps ?')) { log = []; notifiees = {}; sauver(); majChrono(); }
  });

  function barre(el, ratio, seuils) {
    el.querySelector('i').style.width = Math.min(100, ratio * 100) + '%';
    el.classList.toggle('warn', ratio >= seuils[0] && ratio < 1);
    el.classList.toggle('bad', ratio >= 1);
  }

  function majChrono() {
    const now = Date.now();
    const e = Rules.etat(log, now);

    $$('.act').forEach(b => b.classList.toggle('sel', b.dataset.t === e.activite));
    $('#btnStop').disabled = !e.activite;
    $('#statut').innerHTML = e.activite ? `<b>${NOMS[e.activite]}</b> depuis ${heure(e.depuis)} (${hm(now - e.depuis)})` : 'Aucune activité en cours. Choisissez ce que vous faites :';

    $('#avantPause').textContent = hm(e.restantAvantPause);
    barre($('#barPause'), e.conduiteContinue / LIMITES.conduiteContinue, [0.85]);
    let info = `Conduite continue : ${hm(e.conduiteContinue)}. `;
    if (e.finPause) info += now >= e.finPause ? 'Pause validée, vous pouvez repartir.' : `Pause valable à ${heure(e.finPause)}.`;
    else info += e.pauseFractionneeEntamee ? 'Pause de 15 min faite : il reste 30 min à prendre.' : 'Pause de 45 min (ou 15 min puis 30 min).';
    $('#infoPause').textContent = info;

    $('#jour').textContent = `${hm(e.conduiteJour)} / ${hm(e.limiteJour)}`;
    barre($('#barJour'), e.conduiteJour / e.limiteJour, [0.9]);
    $('#semaine').textContent = `${hm(e.semaine)} / 56:00`;
    barre($('#barSemaine'), e.semaine / LIMITES.conduiteSemaine, [0.9]);
    $('#deux').textContent = `${hm(e.deuxSemaines)} / 90:00`;
    $('#prol').textContent = `${e.prolongationsUtilisees} / 2`;
    $('#repos').textContent = e.reposAvant ? jourHeure(e.reposAvant) : '–';
    $('#reposReduit').textContent = e.reposReduitAvant ? `Repos réduit de 9 h (3 fois max. par semaine) : avant ${jourHeure(e.reposReduitAvant)}.` : '';

    // Bandeau
    const bn = $('#banner');
    let cls = '', txt = '';
    if (e.activite === 'conduite' && e.restantAvantPause <= 0) { cls = 'bad'; txt = '⛔ Pause obligatoire maintenant'; }
    else if (e.activite === 'conduite' && e.restantJour <= 0) { cls = 'bad'; txt = '⛔ Limite de conduite journalière atteinte'; }
    else if (e.activite === 'conduite' && e.restantAvantPause <= 30 * MIN) { cls = 'warn'; txt = `⚠️ Pause dans ${hm(e.restantAvantPause)}`; }
    else if (e.finPause && now >= e.finPause) { cls = 'ok'; txt = '✅ Pause validée'; }
    bn.className = 'banner' + (cls ? ' on ' + cls : '');
    bn.textContent = txt;

    // Historique de la journée
    const debut = Math.min(e.debutJournee || now, new Date().setHours(0, 0, 0, 0));
    const items = log.filter(a => (a.end == null || a.end > debut)).slice(-30).reverse();
    $('#hist').innerHTML = items.length ? items.map(a => `<li><span>${NOMS[a.type]}</span><span>${heure(a.start)} – ${a.end ? heure(a.end) : 'en cours'} · <b>${hm((a.end || now) - a.start)}</b></span></li>`).join('') : '<li class="hint">Rien pour l\'instant.</li>';

    // Alertes
    for (const a of Rules.alertes(e)) {
      const cle = a.cle.startsWith('pause-ok') ? a.cle : a.cle + '-' + (e.debutJournee || 0) + '-' + Math.floor((now - e.conduiteContinue) / MIN);
      if (notifiees[cle]) continue;
      notifiees[cle] = now; sauver();
      notifier(a.titre, a.texte, a.cle);
    }
  }

  // ---------- Papiers ----------
  const joursAvant = d => Math.ceil((new Date(d.date + 'T00:00:00') - new Date().setHours(0, 0, 0, 0)) / (24 * H));
  function etatDoc(d) {
    const j = joursAvant(d);
    if (j < 0) return { cls: 'bad', txt: `Expiré depuis ${-j} j` };
    if (j === 0) return { cls: 'bad', txt: 'Expire aujourd\'hui' };
    if (j <= d.rappel) return { cls: 'warn', txt: `Dans ${j} j` };
    return { cls: '', txt: j > 60 ? `Dans ${Math.round(j / 30)} mois` : `Dans ${j} j` };
  }
  function majDocs() {
    docs.sort((a, b) => a.date.localeCompare(b.date));
    $('#docsVide').style.display = docs.length ? 'none' : '';
    $('#btnIcs').style.display = docs.length ? '' : 'none';
    const el = $('#docs');
    el.innerHTML = '';
    let alerte = 0;
    docs.forEach((d, i) => {
      const s = etatDoc(d);
      if (s.cls) alerte++;
      const div = document.createElement('div');
      div.className = 'doc ' + s.cls;
      div.innerHTML = '<div><div class="nm"></div><div class="dt"></div></div><span class="pill"></span>';
      div.querySelector('.nm').textContent = d.nom;
      div.querySelector('.dt').textContent = dateFr(d.date);
      div.querySelector('.pill').textContent = s.txt;
      div.addEventListener('click', () => ouvrirDoc(i));
      el.appendChild(div);
    });
    $('#badge').innerHTML = alerte ? `<span class="badge">${alerte}</span>` : '';
  }
  function verifierDocs() {
    const auj = aujourdhui();
    for (const d of docs) {
      const s = etatDoc(d);
      if (!s.cls) continue;
      const cle = 'doc-' + d.nom + '-' + d.date + '-' + auj;
      if (notifiees[cle]) continue;
      notifiees[cle] = Date.now(); sauver();
      notifier(d.nom, `${s.txt} (${dateFr(d.date)}). Pensez à le renouveler.`, 'doc-' + d.nom);
    }
  }

  const sel = $('#docModele');
  sel.innerHTML = '<option value="">Autre (saisie libre)</option>' + MODELES_PAPIERS.map((m, i) => `<option value="${i}">${m.nom}</option>`).join('');
  sel.addEventListener('change', () => {
    const m = MODELES_PAPIERS[sel.value];
    if (m) { $('#docNom').value = m.nom; $('#docRappel').value = m.rappel; }
  });
  let edition = -1;
  function ouvrirDoc(i) {
    edition = i;
    const d = docs[i] || { nom: '', date: '', rappel: 30 };
    $('#dlgTitre').textContent = i < 0 ? 'Nouvelle échéance' : 'Modifier l\'échéance';
    sel.value = ''; sel.style.display = i < 0 ? '' : 'none';
    $('label[for=docModele]').style.display = i < 0 ? '' : 'none';
    $('#docNom').value = d.nom; $('#docDate').value = d.date; $('#docRappel').value = d.rappel;
    $('#docSuppr').style.visibility = i < 0 ? 'hidden' : 'visible';
    $('#dlgDoc').showModal();
  }
  $('#btnAjout').addEventListener('click', () => ouvrirDoc(-1));
  $('#docAnnuler').addEventListener('click', () => $('#dlgDoc').close());
  $('#docSuppr').addEventListener('click', () => {
    if (edition >= 0 && confirm('Supprimer cette échéance ?')) { docs.splice(edition, 1); sauver(); majDocs(); }
    $('#dlgDoc').close();
  });
  $('#formDoc').addEventListener('submit', () => {
    const d = { nom: $('#docNom').value.trim(), date: $('#docDate').value, rappel: Math.max(1, +$('#docRappel').value || 30) };
    if (!d.nom || !d.date) return;
    if (edition >= 0) docs[edition] = d; else docs.push(d);
    sauver(); majDocs(); verifierDocs();
  });

  // Export agenda (.ics) : un événement à l'échéance avec une alarme X jours avant.
  $('#btnIcs').addEventListener('click', () => {
    const esc = s => s.replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const ev = docs.map((d, i) => {
      const jour = d.date.replace(/-/g, '');
      const fin = new Date(d.date + 'T12:00:00'); fin.setDate(fin.getDate() + 1);
      return ['BEGIN:VEVENT', `UID:track-${jour}-${i}-${encodeURIComponent(d.nom).slice(0, 40)}@track`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${jour}`, `DTEND;VALUE=DATE:${fin.toISOString().slice(0, 10).replace(/-/g, '')}`,
        `SUMMARY:${esc('Échéance : ' + d.nom)}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(d.nom + ' expire bientôt')}`, `TRIGGER:-P${d.rappel}D`, 'END:VALARM',
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(d.nom + ' expire aujourd\'hui')}`, 'TRIGGER:-PT0M', 'END:VALARM',
        'END:VEVENT'].join('\r\n');
    });
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Track//Chauffeurs PL//FR', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a'); a.href = url; a.download = 'echeances-track.ics'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });

  // ---------- Conseils ----------
  let cat = 'Tous';
  const cats = ['Tous', ...new Set(CONSEILS.map(c => c.cat))];
  $('#chips').innerHTML = cats.map(c => `<button data-c="${c}">${c}</button>`).join('');
  $$('#chips button').forEach(b => b.addEventListener('click', () => { cat = b.dataset.c; majConseils(); }));
  $('#recherche').addEventListener('input', majConseils);
  function majConseils() {
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const q = norm($('#recherche').value.trim());
    $$('#chips button').forEach(b => b.classList.toggle('sel', b.dataset.c === cat));
    const liste = CONSEILS.filter(c => (cat === 'Tous' || c.cat === cat) && (!q || norm(c.titre + ' ' + c.texte + ' ' + c.cat).includes(q)));
    $('#tips').innerHTML = liste.length ? liste.map(c => `<details class="tip"><summary><small>${c.cat}</small>${c.titre}</summary><p>${c.texte}</p></details>`).join('') : '<p class="hint">Aucun conseil trouvé.</p>';
  }

  function majChecklist() {
    const auj = aujourdhui();
    let fait = store.get('check', {});
    if (fait.jour !== auj) fait = { jour: auj, ok: [] };
    $('#checklist').innerHTML = CHECKLIST.map((t, i) => `<label class="check"><input type="checkbox" data-i="${i}" ${fait.ok.includes(i) ? 'checked' : ''}><span>${t}</span></label>`).join('');
    const info = () => { $('#checkInfo').textContent = fait.ok.length === CHECKLIST.length ? '✅ Tout est vérifié pour aujourd\'hui. Bonne route !' : `${fait.ok.length} / ${CHECKLIST.length} points vérifiés aujourd'hui.`; };
    $$('#checklist input').forEach(c => c.addEventListener('change', () => {
      const i = +c.dataset.i;
      fait.ok = c.checked ? [...new Set([...fait.ok, i])] : fait.ok.filter(x => x !== i);
      store.set('check', fait); info();
    }));
    info();
  }
  $('#btnResetCheck').addEventListener('click', () => { store.set('check', {}); majChecklist(); });

  // ---------- Démarrage ----------
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  purger(); sauver();
  majBoutonNotif(); majChrono(); majDocs(); majConseils(); majChecklist(); verifierDocs();
  setInterval(majChrono, 15 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { majChrono(); majDocs(); verifierDocs(); } });

  // Garde l'écran allumé pendant la conduite (si le navigateur le permet).
  let verrou = null;
  async function ecranAllume() {
    try {
      const actif = log.some(a => a.end == null && a.type === 'conduite');
      if (actif && !verrou && 'wakeLock' in navigator && !document.hidden) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); }
      if (!actif && verrou) { await verrou.release(); verrou = null; }
    } catch (e) { verrou = null; }
  }
  setInterval(ecranAllume, 10 * 1000);
  document.addEventListener('click', () => setTimeout(ecranAllume, 100));
})();
