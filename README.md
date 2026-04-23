# VOTENOW — Plateforme d'Élection

Application web statique de gestion d'élection développée en HTML5, CSS3 et JavaScript ES6+.

## Fonctionnalités

- **Accueil** : titre, stats en temps réel, ticker animé
- **Administration** : ajout et suppression de candidats
- **Vote** : processus en 3 étapes, anti double-vote via localStorage
- **Résultats** : classement, barres proportionnelles, affichage du leader

## Structure

```
votenow/
├── index.html   — Structure HTML sémantique
├── style.css    — Design éditorial noir/blanc/gris
├── app.js       — Logique applicative JS
└── README.md    — Ce fichier
```

## Démarrage

Ouvrir `index.html` dans un navigateur moderne (Chrome, Firefox, Safari, Edge).

## Contraintes techniques

- Aucun framework (vanilla HTML/CSS/JS)
- Aucun backend
- Stockage : tableaux JS en mémoire + localStorage pour les votants
- Compatible mobile (responsive)

---

Université Iba Der Thiam de Thiès · UFR SET · L2 Informatique
