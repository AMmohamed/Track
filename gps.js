// Onglet GPS : ouverture dans une appli de navigation et itinéraire poids lourds (OpenRouteService).
(function () {
  const $ = s => document.querySelector(s);
  const store = window.TrackStore;
  const ORS = 'https://api.openrouteservice.org';

  const dest = $('#dest');
  dest.value = store.get('gps.dest', '');
  dest.addEventListener('change', () => store.set('gps.dest', dest.value.trim()));

  const erreur = m => { $('#gpsErr').textContent = m || ''; };
  const destination = () => {
    const v = dest.value.trim();
    if (!v) { erreur(T('errVide')); dest.focus(); return null; }
    erreur(''); store.set('gps.dest', v); return v;
  };
  const ouvrir = url => { window.location.href = url; };

  // Liens d'ouverture (sur Android, ils ouvrent directement l'appli installée).
  const lienGmaps = (d, origine, etapes) => {
    const p = new URLSearchParams({ api: '1', destination: d, travelmode: 'driving' });
    if (origine) p.set('origin', origine);
    if (etapes && etapes.length) p.set('waypoints', etapes.join('|'));
    return 'https://www.google.com/maps/dir/?' + p.toString();
  };
  $('#btnGmaps').addEventListener('click', () => { const d = destination(); if (d) ouvrir(lienGmaps(d)); });
  $('#btnWaze').addEventListener('click', () => { const d = destination(); if (d) ouvrir('https://waze.com/ul?' + new URLSearchParams({ q: d, navigate: 'yes' })); });
  // geo: ouvre le choix des applis GPS installées sur Android.
  $('#btnAutre').addEventListener('click', () => { const d = destination(); if (d) ouvrir('geo:0,0?q=' + encodeURIComponent(d)); });

  // ---------- Itinéraire poids lourds ----------
  const champs = { orsKey: 'gps.cle', pHauteur: 'gps.hauteur', pLargeur: 'gps.largeur', pLongueur: 'gps.longueur', pPoids: 'gps.poids', pEssieu: 'gps.essieu' };
  const defauts = { pHauteur: 4, pLargeur: 2.55, pLongueur: 16.5, pPoids: 40, pEssieu: 11.5 };
  for (const [id, k] of Object.entries(champs)) {
    const el = $('#' + id);
    el.value = store.get(k, defauts[id] ?? '');
    el.addEventListener('change', () => store.set(k, el.value.trim()));
  }
  const adr = $('#pAdr');
  adr.checked = store.get('gps.adr', false);
  adr.addEventListener('change', () => store.set('gps.adr', adr.checked));

  const etat = m => { $('#itiEtat').textContent = m || ''; };
  const nombre = id => { const v = parseFloat(String($('#' + id).value).replace(',', '.')); return v > 0 ? v : undefined; };

  function maPosition() {
    return new Promise((ok, ko) => {
      if (!navigator.geolocation) return ko(new Error('geo'));
      navigator.geolocation.getCurrentPosition(p => ok([p.coords.longitude, p.coords.latitude]), ko, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
  }

  async function geocoder(cle, texte, autour) {
    const p = new URLSearchParams({ api_key: cle, text: texte, size: '1' });
    if (autour) { p.set('focus.point.lon', autour[0]); p.set('focus.point.lat', autour[1]); }
    const r = await fetch(ORS + '/geocode/search?' + p);
    if (!r.ok) throw new Error(await messageErreur(r));
    const j = await r.json();
    const f = j.features && j.features[0];
    if (!f) throw new Error(T('errDest'));
    return { coord: f.geometry.coordinates, nom: f.properties.label || texte };
  }

  async function messageErreur(r) {
    try { const j = await r.json(); return (j.error && (j.error.message || j.error)) || j.message || ('HTTP ' + r.status); } catch (e) { return 'HTTP ' + r.status; }
  }

  async function itineraire(cle, depart, arrivee) {
    const restrictions = { height: nombre('pHauteur'), width: nombre('pLargeur'), length: nombre('pLongueur'), weight: nombre('pPoids'), axleload: nombre('pEssieu') };
    if (adr.checked) restrictions.hazmat = true;
    Object.keys(restrictions).forEach(k => restrictions[k] === undefined && delete restrictions[k]);
    const r = await fetch(ORS + '/v2/directions/driving-hgv/geojson', {
      method: 'POST',
      headers: { 'Authorization': cle, 'Content-Type': 'application/json', 'Accept': 'application/geo+json, application/json' },
      body: JSON.stringify({ coordinates: [depart, arrivee], language: langue().ors, options: { vehicle_type: 'hgv', profile_params: { restrictions } } }),
    });
    if (!r.ok) throw new Error(await messageErreur(r));
    const j = await r.json();
    const f = j.features && j.features[0];
    if (!f) throw new Error('vide');
    return { coords: f.geometry.coordinates, distance: f.properties.summary.distance, duree: f.properties.summary.duration };
  }

  // Choisit n points répartis régulièrement le long du trajet (hors départ/arrivée).
  function pointsDePassage(coords, n) {
    if (coords.length < 3) return [];
    const d = [0];
    const dist = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.5);
    for (let i = 1; i < coords.length; i++) d.push(d[i - 1] + dist(coords[i - 1], coords[i]));
    const total = d[d.length - 1], out = [];
    let i = 0;
    for (let k = 1; k <= n; k++) {
      const cible = total * k / (n + 1);
      while (i < d.length - 1 && d[i] < cible) i++;
      const c = coords[i];
      out.push(c[1].toFixed(5) + ',' + c[0].toFixed(5));
    }
    return out;
  }
  window.TrackGps = { pointsDePassage, lienGmaps };

  let carte = null, trace = null, marqueurs = [], dernier = null;
  function afficher(res, depart, arrivee) {
    const el = $('#carte');
    el.classList.add('on');
    if (!carte && window.L) {
      carte = L.map(el, { zoomControl: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(carte);
    }
    if (carte) {
      if (trace) trace.remove();
      marqueurs.forEach(m => m.remove());
      trace = L.polyline(res.coords.map(c => [c[1], c[0]]), { color: '#f5b301', weight: 5 }).addTo(carte);
      marqueurs = [L.circleMarker([depart[1], depart[0]], { radius: 7, color: '#3b82f6', fillOpacity: 1 }).addTo(carte),
        L.circleMarker([arrivee.coord[1], arrivee.coord[0]], { radius: 7, color: '#ef4444', fillOpacity: 1 }).addTo(carte)];
      setTimeout(() => { carte.invalidateSize(); carte.fitBounds(trace.getBounds(), { padding: [20, 20] }); }, 50);
    }
    $('#itiVers').textContent = T('vers', { lieu: arrivee.nom });
    $('#itiResume').textContent = T('resume', { km: Math.round(res.distance / 1000), d: hm(res.duree * 1000) });
    $('#itiRes').style.display = '';
  }

  $('#btnCalcul').addEventListener('click', async () => {
    const d = destination(); if (!d) return;
    const cle = $('#orsKey').value.trim();
    if (!cle) { etat(T('errCle')); $('#orsKey').focus(); return; }
    store.set('gps.cle', cle);
    const b = $('#btnCalcul'); b.disabled = true;
    try {
      etat(T('position'));
      let depart;
      try { depart = await maPosition(); } catch (e) { throw new Error(T('errPos')); }
      etat(T('calcul'));
      const arrivee = await geocoder(cle, d, depart);
      const res = await itineraire(cle, depart, arrivee.coord);
      dernier = { res, depart, arrivee };
      afficher(res, depart, arrivee);
      etat('');
    } catch (e) {
      etat(e.message === T('errPos') || e.message === T('errDest') ? e.message : T('errIti', { m: e.message }));
    } finally { b.disabled = false; }
  });

  $('#btnItiGmaps').addEventListener('click', () => {
    if (!dernier) return;
    const { res, depart, arrivee } = dernier;
    const etapes = pointsDePassage(res.coords, 8);
    ouvrir(lienGmaps(arrivee.coord[1].toFixed(5) + ',' + arrivee.coord[0].toFixed(5), depart[1].toFixed(5) + ',' + depart[0].toFixed(5), etapes));
  });

  document.addEventListener('langue', () => { if (dernier) afficher(dernier.res, dernier.depart, dernier.arrivee); });
  document.addEventListener('ecran', e => { if (e.detail === 'gps' && carte) setTimeout(() => carte.invalidateSize(), 50); });
  $('#itiBloc').addEventListener('toggle', () => { if (carte) setTimeout(() => carte.invalidateSize(), 50); });
})();
