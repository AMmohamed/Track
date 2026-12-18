// Calculs des temps de conduite et de repos (règlement CE 561/2006).
// Fonctionne dans le navigateur (window.Rules) et sous Node (module.exports) pour les tests.
(function (root) {
  const MIN = 60 * 1000, H = 60 * MIN;

  const LIMITES = {
    conduiteContinue: 4.5 * H,   // 4 h 30 avant une pause
    pauseComplete: 45 * MIN,     // pause de 45 min
    pauseFract1: 15 * MIN,       // ou 15 min ...
    pauseFract2: 30 * MIN,       // ... puis 30 min
    conduiteJour: 9 * H,         // 9 h par jour
    conduiteJourProlongee: 10 * H, // 10 h, deux fois par semaine
    prolongationsParSemaine: 2,
    conduiteSemaine: 56 * H,
    conduite2Semaines: 90 * H,
    reposJournalier: 11 * H,
    reposJournalierReduit: 9 * H,
    reposFract1: 3 * H,          // repos fractionné 3 h + 9 h
    reposHebdo: 45 * H,
    reposHebdoReduit: 24 * H,
  };

  // Découpe les activités en segments [début, fin] bornés à "maintenant".
  function segments(log, now) {
    return log
      .map(a => ({ type: a.type, start: a.start, end: a.end == null ? now : Math.min(a.end, now) }))
      .filter(s => s.end > s.start)
      .sort((a, b) => a.start - b.start);
  }

  const estArret = t => t === 'pause' || t === 'repos';

  // Durée de conduite depuis la dernière pause valable (45 min, ou 15 + 30 min).
  function conduiteContinue(segs) {
    let conduite = 0, fract1 = false;
    for (const s of segs) {
      const d = s.end - s.start;
      if (s.type === 'conduite') conduite += d;
      else if (estArret(s.type)) {
        if (d >= LIMITES.pauseComplete || (fract1 && d >= LIMITES.pauseFract2)) { conduite = 0; fract1 = false; }
        else if (d >= LIMITES.pauseFract1) fract1 = true;
      }
    }
    return { conduite, fract1 };
  }

  // Début de la journée de travail : fin du dernier repos d'au moins 9 h
  // (ou de la 2e partie d'un repos fractionné 3 h + 9 h). Les arrêts consécutifs sont cumulés.
  function debutJournee(segs) {
    let debut = null, arret = null;
    for (const s of segs) {
      if (estArret(s.type)) {
        if (arret && s.start - arret.end < MIN) arret.end = s.end; else arret = { start: s.start, end: s.end };
      } else {
        if (arret && arret.end - arret.start >= LIMITES.reposJournalierReduit) debut = arret.end;
        if (debut == null) debut = s.start;
        arret = null;
      }
    }
    return debut;
  }

  function conduiteEntre(segs, a, b) {
    let total = 0;
    for (const s of segs) {
      if (s.type !== 'conduite') continue;
      const d = Math.min(s.end, b) - Math.max(s.start, a);
      if (d > 0) total += d;
    }
    return total;
  }

  function lundi(ts) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getTime();
  }

  // Journées de travail de la semaine (séparées par des repos ≥ 9 h) avec plus de 9 h de conduite.
  function prolongationsSemaine(segs, now) {
    const lun = lundi(now);
    let n = 0, conduite = 0, arret = null;
    const clore = () => { if (conduite > LIMITES.conduiteJour) n++; conduite = 0; };
    for (const s of segs) {
      if (s.end <= lun) continue;
      if (estArret(s.type)) {
        if (arret && s.start - arret.end < MIN) arret.end = s.end; else arret = { start: s.start, end: s.end };
        if (arret.end - arret.start >= LIMITES.reposJournalierReduit) clore();
      } else {
        arret = null;
        if (s.type === 'conduite') conduite += Math.min(s.end, now) - Math.max(s.start, lun);
      }
    }
    clore();
    return n;
  }

  function etat(log, now) {
    const segs = segments(log, now);
    const cc = conduiteContinue(segs);
    const debut = debutJournee(segs);
    const lun = lundi(now);
    const conduiteJour = debut == null ? 0 : conduiteEntre(segs, debut, now);
    const prol = prolongationsSemaine(segs, now);
    const jourEnCoursProlonge = conduiteJour > LIMITES.conduiteJour;
    const prolDispo = LIMITES.prolongationsParSemaine - prol + (jourEnCoursProlonge ? 1 : 0);
    const limiteJour = prolDispo > 0 ? LIMITES.conduiteJourProlongee : LIMITES.conduiteJour;
    const semaine = conduiteEntre(segs, lun, now);
    const deuxSemaines = conduiteEntre(segs, lun - 7 * 24 * H, now);
    const enCours = log.find(a => a.end == null) || null;
    // Pour une pause en cours : heure à laquelle elle devient valable.
    let finPause = null;
    if (enCours && estArret(enCours.type)) {
      const avant = conduiteContinue(segs.filter(s => s.start < enCours.start));
      if (avant.conduite > 0) finPause = enCours.start + (avant.fract1 ? LIMITES.pauseFract2 : LIMITES.pauseComplete);
    }
    return {
      maintenant: now,
      finPause,
      activite: enCours ? enCours.type : null,
      depuis: enCours ? enCours.start : null,
      conduiteContinue: cc.conduite,
      restantAvantPause: Math.max(0, LIMITES.conduiteContinue - cc.conduite),
      pauseFractionneeEntamee: cc.fract1,
      pauseNecessaire: cc.fract1 ? LIMITES.pauseFract2 : LIMITES.pauseComplete,
      debutJournee: debut,
      conduiteJour,
      limiteJour,
      prolongationsUtilisees: prol,
      restantJour: Math.max(0, limiteJour - conduiteJour),
      // Le repos journalier doit être pris dans les 24 h suivant le début de journée.
      reposAvant: debut == null ? null : debut + 24 * H - LIMITES.reposJournalier,
      reposReduitAvant: debut == null ? null : debut + 24 * H - LIMITES.reposJournalierReduit,
      semaine,
      restantSemaine: Math.max(0, Math.min(LIMITES.conduiteSemaine - semaine, LIMITES.conduite2Semaines - deuxSemaines)),
      deuxSemaines,
    };
  }

  // Alertes à déclencher selon l'état (chaque clé n'est notifiée qu'une fois).
  function alertes(e) {
    const out = [];
    if (e.activite === 'conduite') {
      const r = e.restantAvantPause;
      if (r <= 0) out.push({ cle: 'pause-0', titre: 'Pause obligatoire', texte: 'Vous avez atteint 4 h 30 de conduite. Arrêtez-vous ' + (e.pauseFractionneeEntamee ? '30 min.' : '45 min.') });
      else if (r <= 15 * MIN) out.push({ cle: 'pause-15', titre: 'Pause dans 15 min', texte: 'Prévoyez un arrêt : il reste ' + Math.ceil(r / MIN) + ' min avant la pause obligatoire.' });
      else if (r <= 30 * MIN) out.push({ cle: 'pause-30', titre: 'Pause dans 30 min', texte: 'Commencez à chercher une aire de repos.' });
      const j = e.restantJour;
      if (j <= 0) out.push({ cle: 'jour-0', titre: 'Conduite journalière atteinte', texte: 'Vous avez atteint votre limite de conduite pour la journée.' });
      else if (j <= 30 * MIN) out.push({ cle: 'jour-30', titre: 'Fin de journée proche', texte: 'Il reste ' + Math.ceil(j / MIN) + ' min de conduite aujourd\'hui.' });
    }
    if (e.activite === 'pause' && e.finPause != null && e.maintenant >= e.finPause) {
      out.push({ cle: 'pause-ok-' + e.depuis, titre: 'Pause validée', texte: 'Votre pause est suffisante, vous pouvez reprendre la route.' });
    }
    return out;
  }

  const api = { LIMITES, MIN, H, segments, conduiteContinue, debutJournee, conduiteEntre, lundi, prolongationsSemaine, etat, alertes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Rules = api;
})(typeof window !== 'undefined' ? window : globalThis);
