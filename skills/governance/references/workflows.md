# Workflows et rôles des agents

## 1. Ce qu'est un workflow

Un workflow dit ce qu'un ticket suit une fois pris : qui l'analyse avant le plan, qui code, qui vérifie, ce qui se passe quand une vérification trouve quelque chose, et ce que devient la PR. Il s'écrit dans `docs/workflows.md` (gabarit `templates/workflows.md`), lu par le skill `tickets` quand il prend et finit un ticket, pas à chaque session : la constitution n'en porte qu'un lien.

Un **cadre fixe de cinq temps**, toujours dans cet ordre :

| Temps | Étapes | Ordre | Rôles |
|---|---|---|---|
| Analyses | 0 à 3 | avant le plan, l'une après l'autre ; chacune reçoit les notes d'avant, et toutes nourrissent le plan | `analyste…` |
| Implémentations | 1 à 4 ; la première est obligatoire | une fois le plan accepté par la personne, l'une après l'autre, sur la même branche | `developpeur…` |
| Vérifications | 0 à 5 | en parallèle, une fois les implémentations poussées et leurs tests au vert | `relecteur…`, `testeur…` |
| Corrections | un réglage | manuelles, ou automatiques en 1 ou 2 tours | le développeur de l'implémentation |
| Fin | un réglage | PR en brouillon, ou prête pour revue quand plus rien n'est à corriger | — |

Pas de graphe libre : pas de dépendance entre étapes, pas de retour en arrière hors de la boucle de corrections. Un workflow bien formé est donc toujours exécutable, et `workflows.mjs` le vérifie.

**L'aiguillage** : un workflow a une étiquette de ticket (`bug`, `sécurité`), un seul est « par défaut ». Le ticket prend le workflow de son étiquette, sinon celui par défaut. Deux étiquettes du ticket qui mènent à deux workflows : la personne choisit. `workflows.mjs --labels bug,api` donne le workflow d'un ticket, étape par étape.

**Commencer petit** : un seul workflow, « Standard », suffit. Un autre s'ajoute quand un type de ticket demande vraiment autre chose : une analyse qui reproduit d'abord un bug, une relecture de sécurité pour ce qui touche les droits.

## 2. Les rôles

Chaque étape est un rôle, décrit dans `docs/agents/<rôle>.md` : ce qu'il reçoit, ses droits, sa méthode, ce qu'il rend. Le début du nom dit le temps où il peut servir ; une équipe ajoute les siens sur ce modèle (`relecteur-accessibilite`, `developpeur-docs`).

| Rôle | Temps | Droits | Rend |
|---|---|---|---|
| `analyste` | Analyses | lecture seule, commandes qui ne changent rien | une note : contexte, plan, risques et questions |
| `developpeur` | Implémentations | écrit sur la branche du ticket ; pousse avec l'accord de la personne | les commits, un résumé critère par critère |
| `relecteur-specs` | Vérifications | lecture seule | un tableau règle par règle, remarques « À corriger » ou « À discuter » |
| `testeur` | Vérifications | lecture seule ; un test jetable pour prouver, jamais commité | un tableau critère par critère : Validé, Non validé, Non vérifiable, avec la preuve |
| `relecteur-securite` | Vérifications | lecture seule, jamais d'essai contre un service réel | un tableau des constats, avec gravité et classement |

Gabarits : `templates/agents/`. Les copier dans `docs/agents/`, les adapter au dépôt (commandes, dossiers, outils de test), retirer ceux qu'aucun workflow n'utilise.

**Tous les rôles sauf le développeur sont en lecture seule**, et chaque étape démarre dans un **contexte neuf** : un sous-agent si l'agent en lance, sinon une nouvelle session qui reçoit le fichier du rôle comme consigne. Un relecteur qui connaît les hypothèses de l'auteur les reprend.

**Pour un agent en particulier** : le fichier du rôle est la consigne, lisible par n'importe quel agent. Son en-tête (`name`, `description`, `tools`) est celui des sous-agents de Claude Code ; un autre agent l'ignore ou a son propre format. Pour Claude Code, `.claude/agents/<rôle>.md` est un lien symbolique vers `docs/agents/<rôle>.md`, jamais une copie : `workflows.mjs` signale un rôle sans ce lien quand le dépôt a un dossier `.claude/`. Les droits écrits dans le rôle se doublent, quand l'agent le permet, de ses propres réglages (outils permis, lectures interdites).

## 3. Remarques, corrections et fin

Les vérifications classent ce qu'elles trouvent :

- **À corriger** : un écart avéré (règle, critère, constitution, faille démontrée) ; un critère **Non validé** compte de même ;
- **À discuter** : un choix possible, des specs muettes, un doute ; un critère **Non vérifiable** compte de même.

**Corrections manuelles** : la personne lit les remarques et choisit ce qui part au développeur. **Automatiques** : les remarques « À corriger » et les critères « Non validé » repartent seuls au développeur, sur la même branche, puis les vérifications repassent, 1 ou 2 tours au plus ; ce qui reste ensuite revient à la personne. « À discuter » et « Non vérifiable » attendent toujours une personne.

**Fin** : par défaut la PR reste en brouillon. « Prête pour revue » la sort du brouillon seulement quand plus rien n'est « À corriger » ni « Non validé » et que les contrôles passent. Dans les deux cas, la PR dit ce qui reste pour une personne (remarques à discuter, critères non vérifiables). Aucun agent n'approuve ni ne fusionne une PR.

## 4. Mettre en place

1. Copier `templates/workflows.md` dans `docs/workflows.md` et les rôles qu'il utilise dans `docs/agents/` ; garder un seul workflow si l'équipe n'en a pas besoin de plus.
2. Adapter les rôles au dépôt : commandes de test, dossiers, outils ; reprendre les consignes de relecture qui existent déjà (sous-agents, modèles de revue).
3. Pour Claude Code : `ln -s ../../docs/agents/<rôle>.md .claude/agents/<rôle>.md`, pour chaque rôle.
4. Ajouter le lien vers `docs/workflows.md` dans la constitution (section « Terminé ») ; le tout dans une PR relue.
5. Contrôler : `node <skill>/scripts/workflows.mjs --strict` (aussi lancé par `audit.mjs`).

Un workflow ou un rôle se modifie comme une règle : dans une PR relue par une autre personne.
