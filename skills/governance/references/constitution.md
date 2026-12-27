# Constitution et règles des dossiers

## 1. Ce qu'est la constitution

`AGENTS.md`, à la racine du dépôt, est lu par les agents à chaque session. Il dit ce qu'aucun outil ne peut dire : où sont les specs et comment le code les cite, les commandes, les règles qui ne se devinent pas du code, quand un ticket est prêt et quand il est terminé. Gabarit : `templates/constitution.md`.

- **100 lignes au plus.** Chaque ligne coûte du contexte à chaque session, et une règle noyée n'est plus suivie. Au-delà de 150 lignes, c'est un signal d'alarme.
- **Ce qu'un outil fait respecter ne s'écrit pas** : formatage, imports, conventions de nommage vérifiées par le linter, types, messages de commit vérifiés par commitlint. La configuration de l'outil fait foi ; la constitution dit seulement de la lire.
- **Une règle a une raison** : une phrase, ou l'apprentissage qui l'a fait naître (`LRN-007`). Sans raison, elle ne se discute pas à l'audit et ne se retire jamais.
- **Pas de règle de politesse ni d'emphase** (« IMPORTANT », majuscules, répétitions) : une règle claire suffit, et une règle ignorée se confie à un outil.
- **La langue est celle de l'équipe.** Commandes et chemins tels qu'on les tape.
- **Les secrets ne se lisent pas** : la constitution interdit de lire, d'afficher ou de committer un secret (`.env*` sauf `.env.example`, clés, jetons). Quand l'agent le permet, ses réglages bloquent ces lectures ; la règle reste pour les agents qui n'en ont pas.

## 2. Règles des dossiers

Une règle qui ne vaut que pour une partie du code (l'API, la base de données, l'interface, les tests de bout en bout) va dans un `AGENTS.md` de ce dossier, lu quand l'agent y travaille. Chacun reste sous 100 lignes et ne répète pas la constitution.

Un agent qui lit un autre nom de fichier (`CLAUDE.md` pour Claude Code, `GEMINI.md`…) reçoit, dans le même dossier, un lien symbolique vers `AGENTS.md`, ou un fichier d'une ligne qui l'importe (`@AGENTS.md` pour Claude Code). Jamais une deuxième version des règles : elles divergent en quelques semaines. `audit.mjs` signale un tel fichier qui ne renvoie pas à `AGENTS.md`.

## 3. Prêt et terminé

Les deux définitions s'écrivent dans la constitution, reliées aux identifiants des specs et aux contrôles qui les vérifient. Le skill `tickets` les lit pour prendre et finir un ticket.

**Prêt** (un ticket se prend) :

- il cite son écran (`E2`) et ses règles (`RF-…`), ou l'exigence (`NF-…`) ou la décision (`ADR-…`) qu'il sert ;
- aucun point ouvert bloquant ne vise ses écrans, ses préalables sont fermés ;
- les décisions qu'il applique sont acceptées ;
- chaque critère d'acceptation dit comment il se vérifie (test, commande, contrôle à la main) : un critère qui ne se vérifie pas ne se recette pas ;
- il dit s'il change un **contrat d'API** (aucun, ajout, dépréciation ou rupture, avec les consommateurs touchés) et ce que demande son **déploiement** (variable, secret, migration, ou « aucun ») : ce qui casse un client ou bloque une mise en production se voit avant le code ;
- les apprentissages de son domaine sont lus.

**Terminé** (avant la revue) :

| Condition | Contrôle |
|---|---|
| Les contrôles du dépôt passent | la commande de la constitution |
| Chaque règle des écrans du ticket a un test qui la cite | `trace.mjs --strict` (`ui-specs`) |
| Le code ne suit aucune décision proposée, remplacée ou abandonnée | `decisions.mjs --strict` (`requirements-doc`) |
| Aucun apprentissage cité n'est inconnu | `learnings.mjs --strict` |
| Ni test désactivé ou supprimé, ni assertion perdue, ni `TODO`, ni erreur masquée | `verify.mjs --strict` (`tickets`) |
| Les specs des écrans relues face au code, dans un contexte neuf | tableau de la relecture (`tickets`, `livraison.md` §4) |
| Décision prise en codant → ADR proposée ; piège découvert → apprentissage | relecture de la PR |
| Apprentissage lu qui a tenu → confirmé ; contredit → corrigé ; sinon « rien pour les apprentissages » | `learnings.mjs --confirm` (`registres.md` §4) |
| Statut des écrans livrés proposé dans les specs | `status.mjs --set e2=done` (`ui-specs`) |

Le **workflow** du ticket (qui analyse, qui vérifie, corrections, fin) n'est pas dans la constitution : il est dans `docs/workflows.md`, que la section « Terminé » cite (`workflows.md`).

Adapter ces listes au projet : retirer ce qui ne s'applique pas (pas de specs UI, pas de cahier des charges), ajouter ce que l'équipe exige déjà (relecture de sécurité pour l'authentification, test de non-régression pour la base). Ne rien inventer que l'équipe ne fera pas.

## 4. Mettre en place

1. **Lire le dépôt** : `README.md`, `CONTRIBUTING.md`, les `AGENTS.md` et `CLAUDE.md` existants, les scripts du `package.json` ou du `Makefile`, la CI, le modèle de PR, la configuration de commitlint, l'emplacement des specs. Une règle existante qui tient se garde, reformulée au besoin.
   Relever aussi les **conventions** : langue, format des commits, sections de la PR, mot-clé qui ferme un ticket, nom des branches, automatismes (hooks, CI). Chacune se présente avec le fichier et la phrase d'où elle vient (« Commits : Conventional Commits, `commitlint.config.mjs` ») ; une convention qu'un outil vérifie déjà ne s'écrit pas, la constitution renvoie à sa configuration.
2. **Proposer** la constitution remplie, les règles des dossiers qui se justifient déjà, le guide de l'équipe (`templates/gouvernance.md` dans `docs/gouvernance.md`) et, si l'équipe veut répartir le travail entre plusieurs agents, ses workflows et leurs rôles (`workflows.md` §4) ; montrer ce qui est retiré d'un fichier existant et pourquoi. Des sous-agents ou consignes de relecture qui existent déjà deviennent des rôles de `docs/agents/`, plutôt que de rester à côté.
3. **Protéger ce qui cadre les agents** : proposer un `CODEOWNERS` (`templates/CODEOWNERS`, dans `.github/` ou `.gitlab/`) qui donne un responsable à la constitution, au guide, aux workflows et aux rôles, aux réglages de `.claude/`, aux décisions et à la CI, avec la règle de branche qui exige sa relecture. Sinon, un agent peut modifier les règles qu'il suit dans la PR même qu'elles encadrent. `audit.mjs` signale ce qui n'a pas de responsable.
4. **Écrire après accord**, dans une PR relue par une personne de l'équipe. Créer le registre des apprentissages au premier piège, pas avant.
5. **Contrôler** : `audit.mjs` ne signale aucun problème.

## 5. Modifier la gouvernance

Toute modification de la constitution, des règles des dossiers ou du guide passe par une PR relue par une autre personne. Une règle ne s'ajoute que par la règle des deux erreurs (`registres.md` §3), et seulement si elle ne contredit aucune règle existante : chercher, dans tous les fichiers de règles, celles qui portent sur le même sujet avant de l'écrire.
