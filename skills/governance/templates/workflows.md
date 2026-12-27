# Workflows

<!-- Ce qu'un ticket suit une fois pris (skill tickets). Un workflow par section « ## » ; le ticket prend
     celui de son étiquette, sinon celui « par défaut ». Cadre fixe, toujours dans cet ordre : Analyses (l'une après
     l'autre), Implémentations (la première obligatoire, les autres sur la même branche), Vérifications (en parallèle),
     Corrections, Fin. Chaque étape est un rôle de docs/agents/, suivi au besoin de sa consigne entre parenthèses.
     Une vérification dont le rôle a une section « ## Quand » ne passe que si le diff touche ses chemins
     (relecteur-donnees : migrations, schémas) : workflows.mjs --labels … --diff le dit pour un ticket.
     Contrôle : node <skill governance>/scripts/workflows.mjs --strict. Retirer les workflows dont l'équipe n'a pas
     besoin : un seul suffit pour commencer. -->

## Standard

- **Étiquette** : par défaut
- **Analyses** : aucune
- **Implémentations** : developpeur-acceptation, developpeur
- **Vérifications** : relecteur-specs, relecteur-decisions, relecteur-donnees, testeur
- **Corrections** : automatiques, 1 tour
- **Fin** : brouillon

## Bug

- **Étiquette** : bug
- **Analyses** : analyste (reproduire le bug et donner le test qui échoue, sans le corriger)
- **Implémentations** : developpeur
- **Vérifications** : relecteur-specs
- **Corrections** : manuelles
- **Fin** : brouillon

## Sécurité

- **Étiquette** : sécurité
- **Analyses** : analyste (surface d'attaque, données et droits touchés)
- **Implémentations** : developpeur
- **Vérifications** : relecteur-securite, relecteur-specs
- **Corrections** : manuelles
- **Fin** : brouillon
