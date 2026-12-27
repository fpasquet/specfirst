# Journal des versions

## 0.3.0 · 27/12/2026

- Tests d'acceptation figés et relectures ciblées. Nouveaux rôles : `developpeur-acceptation`, première implémentation, écrit les tests d'acceptation à partir des seuls critères du ticket, vérifie qu'ils échouent et les commite avec la ligne de fin `Acceptance-Tests: frozen` ; `relecteur-decisions` rend un verdict par décision acceptée (respectée, enfreinte, non concernée, à vérifier) ; `relecteur-donnees` relit migrations, index et transactions. `relecteur-specs` vérifie aussi le périmètre (tout le ticket, rien d'autre, verdict « hors ticket »), et chaque relecteur reste sur son angle, avec peu de remarques justes, chacune liée à une ligne du diff. Une section « ## Quand » dans un rôle de vérification liste les chemins qui le déclenchent : `workflows.mjs --diff` dit quelles vérifications passer, `workflows.mjs` et `audit.mjs` refusent une section sans chemin ou hors des vérifications. Le workflow Standard commence par les tests figés et relit specs, décisions et données.

## 0.2.0 · 27/12/2026

- Workflows et rôles : `docs/workflows.md` répartit un ticket entre plusieurs agents dans un cadre fixe de cinq temps (analyses, implémentations, vérifications en parallèle, corrections manuelles ou en 1 ou 2 tours automatiques, fin), un workflow par étiquette de ticket et un seul par défaut (`references/workflows.md`). Cinq rôles en gabarits (`templates/agents/` : analyste, développeur, relecteur des specs, testeur, relecteur sécurité), tous en lecture seule sauf le développeur. Nouveau script `workflows.mjs` : contrôle de la forme, et `--labels` donne le workflow d'un ticket ; `audit.mjs` fait les mêmes contrôles. La constitution interdit de lire les secrets, et la mise en place relève les conventions du dépôt en citant leur fichier.

## 0.1.1 · 26/12/2026

- La définition de terminé (gabarit de la constitution et `constitution.md` §3) s'appuie sur `verify.mjs --strict` du skill `tickets` pour les tests affaiblis et les erreurs masquées, et demande une relecture des specs face au code dans un contexte neuf.

## 0.1.0 · 26/12/2026

- Premier skill de gouvernance : constitution `AGENTS.md` (gabarit `templates/constitution.md`), règles des dossiers, `CLAUDE.md` en lien ; définitions de prêt et de terminé reliées aux identifiants des specs et à leurs contrôles (`trace.mjs`, `decisions.mjs`, `status.mjs`).
- Registre des apprentissages, un fichier par entrée (`docs/learnings/LRN-NNN-<sujet>.md`, gabarit `templates/learning.md`). `learnings.mjs` : `--new`, `--repeat` (règle des deux erreurs), index dans le `README.md` du dossier, contrôle du registre et des citations ; `--strict` pour la CI.
- `audit.mjs` : partie automatique de l'audit mensuel (problèmes, signaux d'alarme, notes) ; `--record` date l'audit dans `docs/gouvernance.md` (gabarit `templates/gouvernance.md`).
