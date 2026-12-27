---
name: governance
description: >-
  Met en place et fait vivre la gouvernance d'un dépôt où des agents développent à partir des specs :
  constitution courte (AGENTS.md), définitions de prêt et de terminé reliées aux identifiants des
  specs et aux contrôles qui les vérifient, workflows des tickets (analyses, implémentations,
  vérifications en parallèle, corrections, fin) aiguillés par étiquette, un rôle par agent (analyste,
  développeur, relecteurs, testeur), registre des apprentissages (LRN) cité par le code. Règle des
  deux erreurs : un piège se note la première fois et devient une règle la deuxième, dans une PR
  relue. Audit mensuel : règles, registres et workflows, puis relecture des règles périmées ou
  contradictoires. Utiliser dès que la personne parle de gouvernance, d'AGENTS.md ou de CLAUDE.md, de
  règles pour les agents, de definition of ready ou of done, de workflow, d'orchestration ou de
  sous-agents de relecture, d'un piège à noter, d'un agent qui refait la même erreur, ou d'auditer les
  consignes, même sans dire « gouvernance ».
license: MIT
compatibility: >-
  Node 18+ pour les scripts, git pour lister les fichiers du dépôt. Indépendant de l'agent : les règles
  vivent dans AGENTS.md, que les autres noms de fichier (CLAUDE.md…) importent ou relient.
metadata:
  author: fpasquet
  version: "0.5.0"
---

# Gouvernance d'un dépôt développé avec des agents

Ce skill donne à une équipe des règles courtes que les agents suivent, une mémoire de ce qu'elle a appris, et un rendez-vous pour que l'ensemble reste vrai. Il travaille dans le dépôt de l'application, là où les agents codent, avec ou sans specs ; quand il y a des specs (skills `ui-specs` et `requirements-doc`), il relie les règles à leurs identifiants.

Quatre pièces :

- **la constitution** (`AGENTS.md`), lue à chaque session, avec les règles des dossiers, et les définitions de **prêt** et de **terminé** ;
- **les workflows** (`docs/workflows.md`) : ce qu'un ticket suit une fois pris, étape par étape, chaque étape tenue par un rôle (`docs/agents/`) ;
- **les registres** : les apprentissages (`LRN-007`), tenus ici, et les décisions d'architecture (`ADR-003`), tenues par `requirements-doc` ;
- **l'audit mensuel**, mécanique puis relu.

Échanges, règles et registres dans la langue de l'équipe (français par défaut, guillemets « ») ; commandes, chemins et code tels qu'on les tape.

`<skill>` désigne le dossier de ce skill : les scripts se lancent avec `node <skill>/scripts/…` depuis la racine du dépôt.

## Économiser le contexte (à lire en premier)

1. **La constitution se lit en entier** (100 lignes au plus) ; les règles d'un dossier, seulement quand on y travaille.
2. **Un registre se lit par son index** (`docs/learnings/README.md`), puis les seuls apprentissages du domaine en jeu.
3. **Les contrôles sont dans les scripts** : `learnings.mjs` et `audit.mjs` disent ce qui cloche ; ne relire à la main que ce qu'ils ne voient pas.
4. **La mémoire du skill est `docs/gouvernance.md`** : le guide de l'équipe et la date du dernier audit. Le lire en premier lors d'une reprise.

| Mode | À lire |
|---|---|
| Mettre en place | `references/constitution.md`, puis `README.md`, `CONTRIBUTING.md`, les fichiers de règles existants, les scripts et la CI du dépôt |
| Noter un apprentissage | `references/registres.md` §1 à §3, l'index du registre |
| Workflows et rôles | `references/workflows.md`, la sortie de `workflows.mjs`, les sous-agents et consignes de relecture existants |
| Ajouter une règle | `references/registres.md` §3, `references/constitution.md` §1 et §5, les fichiers de règles qui portent sur le même sujet |
| Auditer | `references/audit.md`, la sortie d'`audit.mjs`, les fichiers de règles, l'index du registre |

## Fichiers

| Fichier | Rôle |
|---|---|
| `AGENTS.md` | Constitution, à la racine, 100 lignes au plus (gabarit `templates/constitution.md`) |
| `<dossier>/AGENTS.md` | Règles d'un dossier, 100 lignes au plus |
| `CLAUDE.md`, `GEMINI.md`… | Lien symbolique vers l'`AGENTS.md` du même dossier, ou une ligne qui l'importe (`@AGENTS.md`) |
| `docs/workflows.md` | Workflows des tickets, dans le cadre en cinq temps (gabarit `templates/workflows.md`) |
| `docs/agents/<rôle>.md` | Un rôle : ce qu'il reçoit, ses droits, sa méthode, ce qu'il rend (gabarits `templates/agents/`) ; `.claude/agents/<rôle>.md` en est un lien pour Claude Code |
| `docs/learnings/LRN-NNN-<sujet>.md` | Un apprentissage (gabarit `templates/learning.md`) ; `README.md` du dossier porte l'index généré |
| `docs/gouvernance.md` | Guide de l'équipe et date du dernier audit (gabarit `templates/gouvernance.md`) |

Un dépôt qui range déjà ces documents ailleurs garde son emplacement : passer le dossier du registre aux scripts (`learnings.mjs <dossier>`, `audit.mjs --learnings <dossier>`).

## Mettre en place

Suivre `references/constitution.md` §4 :

1. **Lire le dépôt** et ses consignes existantes ; garder ce qui tient.
2. **Proposer** la constitution remplie (`templates/constitution.md`), les règles de dossier qui se justifient déjà, le guide `docs/gouvernance.md`. Montrer ce qui sort d'un fichier existant, et pourquoi (règle qu'un outil fait déjà respecter, règle périmée, doublon).
3. **Prêt et terminé** reprennent les identifiants et les contrôles des specs quand le projet en a (`constitution.md` §3) ; sinon, seulement ce que l'équipe exige déjà. Ne rien inventer qu'elle ne fera pas.
4. **Protéger ce qui cadre les agents** : un `CODEOWNERS` (`templates/CODEOWNERS`) donne un responsable à la constitution, aux workflows, aux rôles, aux décisions et à la CI, pour qu'un agent ne change pas seul les règles qu'il suit.
5. **Écrire après accord**, dans une PR relue par une personne. Le registre des apprentissages naît au premier piège.
6. **Contrôler** : `node <skill>/scripts/audit.mjs` ne signale aucun problème.

## Workflows et rôles

Quand l'équipe veut répartir un ticket entre plusieurs agents (une analyse avant le code, des relectures et une recette après), suivre `references/workflows.md` :

1. **Un cadre fixe de cinq temps** : Analyses (l'une après l'autre), Implémentations (la première obligatoire), Vérifications (en parallèle), Corrections (manuelles, ou automatiques en 1 ou 2 tours), Fin (PR en brouillon, ou prête pour revue quand plus rien n'est à corriger). Pas de graphe libre.
2. **Un workflow par type de ticket** qui en a vraiment besoin, choisi par l'étiquette du ticket ; un seul « par défaut ». Commencer par un seul workflow.
3. **Un rôle par étape**, copié de `templates/agents/` dans `docs/agents/` et adapté au dépôt. Tous les rôles sauf les développeurs sont en lecture seule, et chaque étape démarre dans un contexte neuf.
4. **Les tests d'acceptation avant le code** : `developpeur-acceptation`, première implémentation, les écrit à partir des seuls critères du ticket et les commite figés ; le développeur n'y touche plus (`verify.mjs` du skill `tickets` le relève).
5. **Une vérification selon le diff** : un rôle dont la section « ## Quand » liste des chemins (`relecteur-donnees` : migrations, schémas) ne passe que si le diff en touche un.
6. **Contrôler** : `node <skill>/scripts/workflows.mjs --strict` ; `--labels bug --diff` donne le workflow d'un ticket, étape par étape, et les vérifications que son diff déclenche. Le skill `tickets` le suit pour prendre et finir un ticket.

## Noter un apprentissage

Quand un piège se découvre, qu'un bug surprend par sa cause ou qu'un agent se trompe d'une façon qui peut revenir :

```bash
node <skill>/scripts/learnings.mjs --new "Titre court" --domain <domaine>
```

Remplir Contexte, Leçon et Où vérifier (`references/registres.md` §1), en citant les identifiants en jeu, puis relancer `learnings.mjs` : l'index se réécrit, les incohérences et les citations inconnues sortent. L'apprentissage se commite dans la PR qui l'a découvert. Une correction ponctuelle qui ne reviendra pas ne s'écrit nulle part.

**À la fin d'un ticket qui en a lu**, chaque apprentissage du domaine a une issue dans la PR (`references/registres.md` §4) : il a tenu, `learnings.mjs --confirm LRN-007` ; le ticket le contredit, le corriger puis le confirmer ; un piège nouveau, `--new` ; sinon « rien pour les apprentissages ». `audit.mjs` signale ceux que personne n'a vérifiés depuis 180 jours.

## La règle des deux erreurs

Une règle ne s'ajoute que si la même erreur est arrivée deux fois (`references/registres.md` §3) :

1. l'erreur revient sur un sujet qui a déjà son apprentissage : `learnings.mjs --repeat LRN-007` ;
2. proposer une règle d'une ligne, dans l'`AGENTS.md` du dossier concerné, avec l'apprentissage comme raison, après avoir cherché les règles qui portent sur le même sujet : aucune ne doit la contredire ;
3. si un outil peut la faire respecter (test, linter, CI, hook de l'agent), proposer plutôt l'outil ;
4. remplir le champ `Règle` de l'apprentissage ; le tout dans une PR relue par une autre personne.

Quand la personne corrige l'agent une première fois sur un sujet sans apprentissage, proposer d'en écrire un si l'erreur peut revenir ; ne pas ajouter de règle.

## Auditer

Une fois par mois, ou quand `audit.mjs` signale que le dernier audit date de plus de 35 jours (`references/audit.md`) :

1. `node <skill>/scripts/audit.mjs` : problèmes, signaux d'alarme, notes ;
2. relire ce que le script ne voit pas : règles périmées, contradictions, règles qu'un outil fait déjà respecter, règles ignorées, apprentissages devenus faux ;
3. présenter un tableau (constat, fichier, proposition) ; appliquer après accord, dans une PR relue ;
4. `audit.mjs --record` inscrit la date de l'audit dans `docs/gouvernance.md`.

`audit.mjs --strict` échoue seulement sur un problème : la CI de l'application le lance à chaque PR quand le skill est installé (modèles `templates/ci/` du skill `ui-specs`).

## Ressources

| Fichier | Rôle |
|---|---|
| `references/constitution.md` | Constitution, règles des dossiers, prêt et terminé, mise en place, modifier la gouvernance |
| `references/registres.md` | Apprentissages (format, index, contrôles), règle des deux erreurs, élagage, lien avec les décisions |
| `references/audit.md` | Audit mensuel : partie automatique, partie relue, signaux d'alarme et remèdes |
| `templates/constitution.md` | Gabarit d'`AGENTS.md`, avec prêt et terminé reliés aux specs |
| `templates/learning.md` | Gabarit d'un apprentissage |
| `references/workflows.md` | Cadre en cinq temps, aiguillage, rôles et leurs droits, remarques et corrections, fin, mise en place |
| `templates/workflows.md` | Gabarit de `docs/workflows.md` : Standard, Bug, Sécurité |
| `templates/CODEOWNERS` | Responsables des fichiers qui cadrent les agents, relus avant toute fusion |
| `templates/agents/` | Rôles : `analyste`, `developpeur-acceptation`, `developpeur`, `relecteur-specs`, `relecteur-decisions`, `relecteur-donnees`, `testeur`, `relecteur-securite` |
| `templates/gouvernance.md` | Guide de l'équipe : où sont les règles, registres, deux erreurs, audit, signaux |
| `scripts/learnings.mjs` | Nouvel apprentissage (`--new`), erreur répétée (`--repeat`), apprentissage qui tient (`--confirm`), index et contrôles du registre |
| `scripts/audit.mjs` | Partie automatique de l'audit ; `--record` date l'audit |
| `scripts/workflows.mjs` | Contrôle des workflows ; `--labels` donne le workflow d'un ticket, étape par étape ; `--diff`, les vérifications que déclenche son diff |
| `scripts/flows.mjs` | Lecture et contrôle de `docs/workflows.md` et des sections « ## Quand » des rôles, partagés par `workflows.mjs` et `audit.mjs` |
| `scripts/registers.mjs` | Lecture des registres et des fichiers du dépôt, partagée par les deux scripts |

## Ce que ce skill ne fait pas

- Il n'écrit pas les décisions d'architecture : `requirements-doc` tient leur registre.
- Il n'impose pas de règle que l'équipe n'a pas validée : il propose, une personne relit la PR.
- Il ne recopie pas la configuration des outils dans les règles, et ne règle ni les permissions ni les hooks d'un agent en particulier : il dit ce qu'ils devraient bloquer (secrets, écritures des rôles en lecture seule).
- Il n'exécute pas les workflows : le skill `tickets` les suit, et l'agent lance les rôles comme sous-agents s'il le peut, sinon en nouvelles sessions.
