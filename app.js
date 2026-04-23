/**
 * VOTENOW — app.js
 * Application de gestion d'élection
 * HTML5 / CSS3 / JavaScript ES6+
 * Stockage : tableaux JS + localStorage
 */

document.addEventListener('DOMContentLoaded', () => {

  // ================================================
  // ÉTAT DE L'APPLICATION
  // ================================================

  /** @type {Array<{id: number, nom: string, slogan: string, voix: number}>} */
  let candidats = [];

  /** @type {Set<string>} identifiants ayant déjà voté */
  let votants = new Set(JSON.parse(localStorage.getItem('votenow_votants') || '[]'));

  /** Identifiant du candidat sélectionné pendant le vote */
  let selectedCandidatId = null;

  /** Identifiant saisi par le votant */
  let currentVotantId = '';

  // ================================================
  // NAVIGATION
  // ================================================

  const sections = document.querySelectorAll('.page-section');
  const navLinks = document.querySelectorAll('.nav-link[data-section]');
  const heroBtns = document.querySelectorAll('[data-section]');
  const burger   = document.getElementById('burger');
  const mainNav  = document.getElementById('main-nav');
  const header   = document.getElementById('site-header');

  /**
   * Affiche la section demandée et met à jour la nav
   * @param {string} sectionId
   */
  function showSection(sectionId) {
    sections.forEach(s => s.classList.remove('active'));
    const target = document.getElementById(sectionId);
    if (target) target.classList.add('active');

    // Highlight nav link
    navLinks.forEach(l => {
      l.classList.toggle('active-nav', l.dataset.section === sectionId);
    });

    // Fermer le menu mobile
    mainNav.classList.remove('open');

    // Scroll en haut
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Mettre à jour les données si on va sur résultats ou accueil
    if (sectionId === 'results') updateResults();
    if (sectionId === 'home')    updateHomeStats();
  }

  // Tous les boutons/liens avec data-section
  heroBtns.forEach(btn => {
    btn.addEventListener('click', () => showSection(btn.dataset.section));
  });

  // Burger menu
  burger.addEventListener('click', () => mainNav.classList.toggle('open'));

  // Header scroll effect
  window.addEventListener('scroll', () => {
    header.classList.toggle('scrolled', window.scrollY > 10);
  });

  // ================================================
  // STATS ACCUEIL
  // ================================================

  function updateHomeStats() {
    const total = candidats.reduce((acc, c) => acc + c.voix, 0);
    document.getElementById('homeTotal').textContent = total;
    document.getElementById('homeCands').textContent = candidats.length;

    // Leader
    const leader = candidats.length
      ? candidats.reduce((a, b) => b.voix > a.voix ? b : a)
      : null;
    const leaderEl = document.getElementById('homeLeader');
    if (leader && leader.voix > 0) {
      leaderEl.textContent = leader.nom.split(' ')[0]; // Prénom ou premier mot
    } else {
      leaderEl.textContent = '—';
    }
  }

  // ================================================
  // ADMINISTRATION — CANDIDATS
  // ================================================

  const candForm    = document.getElementById('cand_formul');
  const adminMsg    = document.getElementById('adminMessage');
  const cantEl      = document.getElementById('cant');
  const emptyMsg    = document.getElementById('admin-empty');
  const countBadge  = document.getElementById('cand-count-badge');

  /**
   * Rendu de la liste des candidats dans l'admin
   */
  function renderAdminCandidats() {
    cantEl.innerHTML = '';
    emptyMsg.style.display = candidats.length === 0 ? 'block' : 'none';
    countBadge.textContent = candidats.length;

    candidats.forEach(cand => {
      const item = document.createElement('div');
      item.className = 'admin-cand-item';
      item.innerHTML = `
        <div class="admin-cand-info">
          <div class="admin-cand-name">${escapeHtml(cand.nom)}</div>
          <div class="admin-cand-slogan">"${escapeHtml(cand.slogan)}"</div>
        </div>
        <button class="btn-delete" data-id="${cand.id}">Supprimer</button>
      `;
      cantEl.appendChild(item);
    });

    // Handlers suppression
    cantEl.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.dataset.id, 10);
        candidats = candidats.filter(c => c.id !== id);
        renderAdminCandidats();
        renderVoteCandidats();
        updateResults();
        updateHomeStats();
      });
    });
  }

  // Formulaire ajout candidat
  candForm.addEventListener('submit', e => {
    e.preventDefault();
    const nom    = document.getElementById('cand_nom').value.trim();
    const slogan = document.getElementById('cand_slogan').value.trim();

    if (!nom || !slogan) {
      showToast(adminMsg, 'Veuillez renseigner le nom et le slogan.', 'error');
      return;
    }

    // Vérifier doublon de nom
    if (candidats.some(c => c.nom.toLowerCase() === nom.toLowerCase())) {
      showToast(adminMsg, 'Un candidat avec ce nom existe déjà.', 'error');
      return;
    }

    const newCand = {
      id: Date.now(),
      nom,
      slogan,
      voix: 0
    };

    candidats.push(newCand);
    renderAdminCandidats();
    renderVoteCandidats();
    updateHomeStats();
    candForm.reset();
    showToast(adminMsg, `${nom} ajouté avec succès.`, 'success');
  });

  // ================================================
  // VOTE — LOGIQUE 3 ÉTAPES
  // ================================================

  const votantInput   = document.getElementById('votant');
  const btnNextStep   = document.getElementById('btn-next-step');
  const stepCandidate = document.getElementById('step-candidate');
  const stepConfirm   = document.getElementById('step-confirm');
  const choixCand     = document.getElementById('choix_cand');
  const voteMsg       = document.getElementById('voteMessage');
  const btnVoteFinal  = document.getElementById('btn-vote-final');
  const summaryId     = document.getElementById('summary-id');
  const summaryCand   = document.getElementById('summary-cand');

  /**
   * Rendu des cartes de candidats dans la section vote
   */
  function renderVoteCandidats() {
    choixCand.innerHTML = '';
    selectedCandidatId = null;

    if (candidats.length === 0) {
      choixCand.innerHTML = '<p style="font-size:0.85rem;color:var(--grey-500);font-style:italic;">Aucun candidat disponible.<br>Ajoutez-en dans l\'Administration.</p>';
      return;
    }

    candidats.forEach(cand => {
      const card = document.createElement('div');
      card.className = 'cand-vote-card';
      card.dataset.id = cand.id;
      card.innerHTML = `
        <div class="cand-radio"></div>
        <div class="cand-info-small">
          <div class="cand-name-small">${escapeHtml(cand.nom)}</div>
          <div class="cand-slogan-small">${escapeHtml(cand.slogan)}</div>
        </div>
      `;

      card.addEventListener('click', () => {
        // Désélectionner tout
        choixCand.querySelectorAll('.cand-vote-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedCandidatId = cand.id;

        // Mise à jour résumé
        summaryCand.textContent = cand.nom;

        // Débloquer étape 3
        stepConfirm.classList.remove('locked');
      });

      choixCand.appendChild(card);
    });
  }

  // Étape 1 → 2 : vérifier identifiant
  btnNextStep.addEventListener('click', () => {
    const id = votantInput.value.trim();

    if (!id) {
      showToast(voteMsg, 'Veuillez saisir votre identifiant.', 'error');
      return;
    }

    if (candidats.length === 0) {
      showToast(voteMsg, 'Aucun candidat disponible. Contactez l\'administrateur.', 'error');
      return;
    }

    // Vérifier double vote
    if (votants.has(id.toLowerCase())) {
      showToast(voteMsg, `L'identifiant "${id}" a déjà voté.`, 'error');
      return;
    }

    // Passer à l'étape 2
    currentVotantId = id;
    summaryId.textContent = id;
    stepCandidate.classList.remove('locked');
    hideToast(voteMsg);

    // Scroll doux vers l'étape 2
    stepCandidate.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  // Étape 3 : valider le vote
  btnVoteFinal.addEventListener('click', () => {
    if (!currentVotantId) {
      showToast(voteMsg, 'Identifiant manquant.', 'error');
      return;
    }

    if (!selectedCandidatId) {
      showToast(voteMsg, 'Veuillez sélectionner un candidat.', 'error');
      return;
    }

    // Enregistrer le vote
    const cand = candidats.find(c => c.id === selectedCandidatId);
    if (!cand) {
      showToast(voteMsg, 'Candidat introuvable.', 'error');
      return;
    }

    cand.voix++;
    votants.add(currentVotantId.toLowerCase());

    // Persister les votants
    localStorage.setItem('votenow_votants', JSON.stringify([...votants]));

    // Réinitialiser le formulaire
    votantInput.value = '';
    currentVotantId = '';
    selectedCandidatId = null;
    summaryId.textContent = '—';
    summaryCand.textContent = '—';
    stepCandidate.classList.add('locked');
    stepConfirm.classList.add('locked');
    renderVoteCandidats();

    showToast(voteMsg, `Vote pour ${cand.nom} enregistré !`, 'success');
    updateResults();
    updateHomeStats();
  });

  // ================================================
  // RÉSULTATS
  // ================================================

  const totalVotesEl     = document.getElementById('totalVotes');
  const totalCandsEl     = document.getElementById('totalCandidates');
  const gagnantBanner    = document.getElementById('gagnant');
  const gagnantNomEl     = document.getElementById('gagnant_nom');
  const gagnantVoixEl    = document.getElementById('gagnant_voix');
  const afficherVoixList = document.getElementById('affiche_voix_list');

  /**
   * Met à jour la section résultats
   */
  function updateResults() {
    const total = candidats.reduce((acc, c) => acc + c.voix, 0);
    totalVotesEl.textContent = total;
    totalCandsEl.textContent = candidats.length;

    afficherVoixList.innerHTML = '';

    if (candidats.length === 0) {
      afficherVoixList.innerHTML = '<p style="font-size:0.85rem;color:var(--grey-500);font-style:italic;padding:1rem 0;">Aucun candidat enregistré.</p>';
      gagnantBanner.classList.add('hidden');
      return;
    }

    // Trier par voix décroissantes
    const sorted = [...candidats].sort((a, b) => b.voix - a.voix);
    const maxVoix = sorted[0].voix;

    sorted.forEach((cand, index) => {
      const pct = total > 0 ? Math.round((cand.voix / total) * 100) : 0;
      const isLeader = cand.voix === maxVoix && maxVoix > 0;

      const item = document.createElement('div');
      item.className = `result-item${isLeader ? ' is-leader' : ''}`;
      item.style.animationDelay = `${index * 0.05}s`;
      item.innerHTML = `
        <div class="result-item-header">
          <span class="result-name">${escapeHtml(cand.nom)}</span>
          <span class="result-votes">${cand.voix} voix · ${pct}%</span>
        </div>
        <div class="result-bar-track">
          <div class="result-bar-fill" style="width: 0%"
               data-target="${total > 0 ? (cand.voix / maxVoix) * 100 : 0}"></div>
        </div>
      `;
      afficherVoixList.appendChild(item);
    });

    // Animer les barres
    requestAnimationFrame(() => {
      afficherVoixList.querySelectorAll('.result-bar-fill').forEach(bar => {
        bar.style.width = bar.dataset.target + '%';
      });
    });

    // Gagnant
    const leader = sorted[0];
    if (leader.voix > 0) {
      gagnantBanner.classList.remove('hidden');
      gagnantNomEl.textContent = leader.nom;
      gagnantVoixEl.textContent = `${leader.voix} voix`;
    } else {
      gagnantBanner.classList.add('hidden');
    }
  }

  // ================================================
  // RESET COMPLET
  // ================================================

  window.resetAll = function () {
    if (!confirm('Réinitialiser tous les candidats, votes et votants ?')) return;
    candidats = [];
    votants   = new Set();
    localStorage.removeItem('votenow_votants');
    renderAdminCandidats();
    renderVoteCandidats();
    updateResults();
    updateHomeStats();
  };

  // Exposer updateResults globalement (pour le bouton HTML inline)
  window.updateResults = updateResults;

  // ================================================
  // UTILITAIRES
  // ================================================

  /**
   * Affiche un message toast
   * @param {HTMLElement} el
   * @param {string} msg
   * @param {'success'|'error'|''} type
   */
  function showToast(el, msg, type = '') {
    el.textContent = msg;
    el.className = `toast${type ? ' ' + type : ''}`;
    // Auto-masquer après 4s
    clearTimeout(el._timer);
    el._timer = setTimeout(() => hideToast(el), 4000);
  }

  function hideToast(el) {
    el.classList.add('hidden');
    el.textContent = '';
  }

  /**
   * Échappe les caractères HTML pour éviter les injections
   * @param {string} str
   * @returns {string}
   */
  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ================================================
  // INITIALISATION
  // ================================================

  renderAdminCandidats();
  renderVoteCandidats();
  updateHomeStats();
  showSection('home');

});
