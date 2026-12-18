// Écrans, langues, stockage local et alertes.
(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const { H, MIN, LIMITES } = Rules;

  // ---------- Stockage ----------
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem('track.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem('track.' + k, JSON.stringify(v)),
  };
  window.TrackStore = store;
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

  // ---------- Langues ----------
  function langueParDefaut() {
    const n = (navigator.language || 'fr').toLowerCase();
    if (n.startsWith('ar')) return 'ar';
    if (n.startsWith('en')) return 'en';
    return 'fr';
  }
  let lang = store.get('langue', null);
  if (!LANGS[lang]) lang = langueParDefaut();
  const L = () => LANGS[lang];
  // Texte traduit avec remplacement des {paramètres}.
  const t = (k, p) => {
    let s = L().ui[k] ?? LANGS.fr.ui[k] ?? k;
    if (p) for (const x in p) s = s.split('{' + x + '}').join(p[x]);
    return s;
  };
  window.T = t;
  window.langue = () => L();

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const sel = $('#langue');
  sel.innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${esc(v.nom)}</option>`).join('');
  sel.addEventListener('change', () => { lang = sel.value; store.set('langue', lang); appliquerLangue(); });

  function appliquerLangue() {
    document.documentElement.lang = lang === 'ary-latn' ? 'ary-Latn' : lang;
    document.documentElement.dir = L().dir;
    sel.value = lang;
    sel.setAttribute('aria-label', t('langue'));
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    const m = $('#docModele');
    m.innerHTML = `<option value="">${esc(t('autre'))}</option>` + L().modeles.map((x, i) => `<option value="${i}">${esc(x.nom)}</option>`).join('');
    cat = null;
    construireChips();
    majBoutonNotif(); majChrono(); majDocs(); majConseils(); majChecklist();
    document.dispatchEvent(new Event('langue'));
  }

  // ---------- Formats ----------
  const hm = ms => { const m = Math.max(0, Math.round(ms / MIN)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  window.hm = hm;
  const heure = ts => new Date(ts).toLocaleTimeString(L().locale, { hour: '2-digit', minute: '2-digit' });
  const jourHeure = ts => new Date(ts).toLocaleString(L().locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const aujourdhui = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dateFr = s => new Date(s + 'T12:00:00').toLocaleDateString(L().locale, { day: 'numeric', month: 'long', year: 'numeric' });

  // ---------- Navigation ----------
  $$('nav button').forEach(b => b.addEventListener('click', () => {
    $$('nav button').forEach(x => x.classList.toggle('sel', x === b));
    $$('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + b.dataset.s));
    window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('ecran', { detail: b.dataset.s }));
  }));

  // ---------- Notifications ----------
  async function notifier(titre, texte, tag) {
    if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate([300, 150, 300, 150, 300]);
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) { await reg.showNotification(titre, { body: texte, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', vibrate: [300, 150, 300], renotify: true, dir: L().dir === 'rtl' ? 'rtl' : 'auto', lang }); return true; }
      new Notification(titre, { body: texte, tag });
      return true;
    } catch (e) { return false; }
  }
  function majBoutonNotif() {
    const b = $('#btnNotif');
    if (!('Notification' in window)) { b.style.display = 'none'; return; }
    b.style.display = Notification.permission === 'granted' ? 'none' : '';
    b.textContent = Notification.permission === 'denied' ? t('notifBloquees') : t('btnNotif');
  }
  $('#btnNotif').addEventListener('click', async () => {
    if (Notification.permission === 'denied') { alert(t('notifBloqueesMsg')); return; }
    await Notification.requestPermission();
    majBoutonNotif();
    if (Notification.permission === 'granted') notifier(t('notifOkT'), t('notifOkX'), 'test');
  });

  // ---------- Temps ----------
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
    if (confirm(t('effacerConfirm'))) { log = []; notifiees = {}; sauver(); majChrono(); }
  });

  function barre(el, ratio, seuil) {
    el.querySelector('i').style.width = Math.min(100, ratio * 100) + '%';
    el.classList.toggle('warn', ratio >= seuil && ratio < 1);
    el.classList.toggle('bad', ratio >= 1);
  }

  function majChrono() {
    const now = Date.now();
    const e = Rules.etat(log, now);

    $$('.act').forEach(b => b.classList.toggle('sel', b.dataset.t === e.activite));
    $('#btnStop').disabled = !e.activite;
    $('#statut').innerHTML = e.activite ? `<b>${esc(t(e.activite))}</b> ${esc(t('statutDepuis', { h: heure(e.depuis), d: hm(now - e.depuis) }))}` : esc(t('statutVide'));

    $('#avantPause').textContent = hm(e.restantAvantPause);
    barre($('#barPause'), e.conduiteContinue / LIMITES.conduiteContinue, 0.85);
    let info = t('conduiteContinue', { d: hm(e.conduiteContinue) }) + ' ';
    if (e.finPause) info += now >= e.finPause ? t('pauseValidee') : t('pauseValableA', { h: heure(e.finPause) });
    else info += e.pauseFractionneeEntamee ? t('pauseReste30') : t('pauseRegle');
    $('#infoPause').textContent = info;

    $('#jour').textContent = `${hm(e.conduiteJour)} / ${hm(e.limiteJour)}`;
    barre($('#barJour'), e.conduiteJour / e.limiteJour, 0.9);
    $('#semaine').textContent = `${hm(e.semaine)} / 56:00`;
    barre($('#barSemaine'), e.semaine / LIMITES.conduiteSemaine, 0.9);
    $('#deux').textContent = `${hm(e.deuxSemaines)} / 90:00`;
    $('#prol').textContent = `${e.prolongationsUtilisees} / 2`;
    $('#repos').textContent = e.reposAvant ? jourHeure(e.reposAvant) : '–';
    $('#reposReduit').textContent = e.reposReduitAvant ? t('reposReduit', { h: jourHeure(e.reposReduitAvant) }) : '';

    // Bandeau
    const bn = $('#banner');
    let cls = '', txt = '';
    if (e.activite === 'conduite' && e.restantAvantPause <= 0) { cls = 'bad'; txt = t('bPause0'); }
    else if (e.activite === 'conduite' && e.restantJour <= 0) { cls = 'bad'; txt = t('bJour0'); }
    else if (e.activite === 'conduite' && e.restantAvantPause <= 30 * MIN) { cls = 'warn'; txt = t('bPauseDans', { d: hm(e.restantAvantPause) }); }
    else if (e.finPause && now >= e.finPause) { cls = 'ok'; txt = t('bPauseOk'); }
    bn.className = 'banner' + (cls ? ' on ' + cls : '');
    bn.textContent = txt;

    // Historique de la journée
    const debut = Math.min(e.debutJournee || now, new Date().setHours(0, 0, 0, 0));
    const items = log.filter(a => (a.end == null || a.end > debut)).slice(-30).reverse();
    $('#hist').innerHTML = items.length ? items.map(a => `<li><span>${esc(t(a.type))}</span><span dir="ltr">${heure(a.start)} – ${a.end ? heure(a.end) : esc(t('enCours'))} · <b>${hm((a.end || now) - a.start)}</b></span></li>`).join('') : `<li class="hint">${esc(t('rien'))}</li>`;

    // Alertes
    for (const a of Rules.alertes(e)) {
      const cle = a.cle.startsWith('pause-ok') ? a.cle : a.cle + '-' + (e.debutJournee || 0) + '-' + Math.floor((now - e.conduiteContinue) / MIN);
      if (notifiees[cle]) continue;
      notifiees[cle] = now; sauver();
      notifier(t('a_' + a.code + '_t', a), t('a_' + a.code + '_x', a), a.cle);
    }
  }

  // ---------- Papiers ----------
  const joursAvant = d => Math.ceil((new Date(d.date + 'T00:00:00') - new Date().setHours(0, 0, 0, 0)) / (24 * H));
  function etatDoc(d) {
    const j = joursAvant(d);
    if (j < 0) return { cls: 'bad', txt: t('expireDepuis', { n: -j }) };
    if (j === 0) return { cls: 'bad', txt: t('expireAuj') };
    if (j <= d.rappel) return { cls: 'warn', txt: t('dansJ', { n: j }) };
    return { cls: '', txt: j > 60 ? t('dansMois', { n: Math.round(j / 30) }) : t('dansJ', { n: j }) };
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
      notifier(d.nom, t('docNotif', { etat: s.txt, date: dateFr(d.date) }), 'doc-' + d.nom);
    }
  }

  const selModele = $('#docModele');
  selModele.addEventListener('change', () => {
    const m = L().modeles[selModele.value];
    if (m) { $('#docNom').value = m.nom; $('#docRappel').value = m.rappel; }
  });
  let edition = -1;
  function ouvrirDoc(i) {
    edition = i;
    const d = docs[i] || { nom: '', date: '', rappel: 30 };
    $('#dlgTitre').textContent = i < 0 ? t('nouvelle') : t('modifier');
    selModele.value = '';
    selModele.style.display = i < 0 ? '' : 'none';
    $('label[for=docModele]').style.display = i < 0 ? '' : 'none';
    $('#docNom').value = d.nom; $('#docDate').value = d.date; $('#docRappel').value = d.rappel;
    $('#docSuppr').style.visibility = i < 0 ? 'hidden' : 'visible';
    $('#dlgDoc').showModal();
  }
  $('#btnAjout').addEventListener('click', () => ouvrirDoc(-1));
  $('#docAnnuler').addEventListener('click', () => $('#dlgDoc').close());
  $('#docSuppr').addEventListener('click', () => {
    if (edition >= 0 && confirm(t('supprConfirm'))) { docs.splice(edition, 1); sauver(); majDocs(); }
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
    const e = s => s.replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const ev = docs.map((d, i) => {
      const jour = d.date.replace(/-/g, '');
      const fin = new Date(d.date + 'T12:00:00'); fin.setDate(fin.getDate() + 1);
      const finJour = fin.getFullYear() + String(fin.getMonth() + 1).padStart(2, '0') + String(fin.getDate()).padStart(2, '0');
      return ['BEGIN:VEVENT', `UID:track-${jour}-${i}-${encodeURIComponent(d.nom).slice(0, 40)}@track`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${jour}`, `DTEND;VALUE=DATE:${finJour}`,
        `SUMMARY:${e(t('icsTitre', { nom: d.nom }))}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(t('icsBientot', { nom: d.nom }))}`, `TRIGGER:-P${d.rappel}D`, 'END:VALARM',
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(t('icsAuj', { nom: d.nom }))}`, 'TRIGGER:-PT0M', 'END:VALARM',
        'END:VEVENT'].join('\r\n');
    });
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Track//Chauffeurs PL//FR', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a'); a.href = url; a.download = 'echeances-track.ics'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });

  // ---------- Conseils ----------
  let cat = null; // null = tous
  function construireChips() {
    const cats = [...new Set(L().conseils.map(c => c.cat))];
    $('#chips').innerHTML = `<button data-c="">${esc(t('tous'))}</button>` + cats.map(c => `<button data-c="${esc(c)}">${esc(c)}</button>`).join('');
    $$('#chips button').forEach(b => b.addEventListener('click', () => { cat = b.dataset.c || null; majConseils(); }));
  }
  $('#recherche').addEventListener('input', () => majConseils());
  function majConseils() {
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const q = norm($('#recherche').value.trim());
    $$('#chips button').forEach(b => b.classList.toggle('sel', (b.dataset.c || null) === cat));
    const liste = L().conseils.filter(c => (!cat || c.cat === cat) && (!q || norm(c.titre + ' ' + c.texte + ' ' + c.cat).includes(q)));
    $('#tips').innerHTML = liste.length ? liste.map(c => `<details class="tip"><summary><small>${esc(c.cat)}</small>${esc(c.titre)}</summary><p>${esc(c.texte)}</p></details>`).join('') : `<p class="hint">${esc(t('aucunConseil'))}</p>`;
  }

  function majChecklist() {
    const liste = L().checklist;
    const auj = aujourdhui();
    let fait = store.get('check', {});
    if (fait.jour !== auj) fait = { jour: auj, ok: [] };
    $('#checklist').innerHTML = liste.map((x, i) => `<label class="check"><input type="checkbox" data-i="${i}" ${fait.ok.includes(i) ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('');
    const info = () => { $('#checkInfo').textContent = fait.ok.length === liste.length ? t('checkOk') : t('checkN', { n: fait.ok.length, t: liste.length }); };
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
  appliquerLangue();
  verifierDocs();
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
