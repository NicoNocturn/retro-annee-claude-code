# Ta rétro 2026 avec Claude Code

Une vidéo verticale façon récap de fin d'année, un chiffre par écran, faite avec tes vrais chiffres : tes conversations Claude Code, tes heures dans le terminal, les lignes que tu as ajoutées dans tes dépôts. Claude Code mesure, te pose quelques questions, écrit le scénario et rend le MP4.

**Ouvre Claude Code dans ton dossier de code, colle ça :**

```text
Je veux ma rétro 2026 en vidéo, façon récap de fin d'année : un chiffre par écran, avec mes vrais chiffres Claude Code et git. Fais-la avec le dépôt https://github.com/NicoNocturn/retro-annee-claude-code en suivant ces étapes, et arrête-toi chaque fois que je dois répondre.

1. Installe. Clone le dépôt ici, puis lance npm install et npm run verifier dans son dossier. S'il manque quelque chose, dis-moi quoi installer et comment, puis attends.

2. Mesure. Dans le dossier du dépôt, lance node scripts/mesurer-conversations.mjs --annee 2026 --sortie mesures/conversations.json. Pour le code, il faut le dossier qui contient mes dépôts : c'est celui où tu as été ouvert s'il en contient plusieurs, sinon demande-le-moi. Avant de compter, regarde quelles adresses git signent mes commits (git config user.email, git log dans deux ou trois dépôts) ; si j'en ai plusieurs, demande-moi lesquelles sont à moi. Puis lance node scripts/mesurer-code.mjs --dossier "<ce dossier>" --annee 2026 --sortie mesures/code.json, avec un --auteur par adresse. Si le script ne trouve qu'un dépôt, arrête-toi : le dossier est faux. Montre-moi ensuite les chiffres dans une table qui dit ce que compte chacun, avec la date de la première conversation trouvée.

3. Interroge-moi. Pose-moi en une seule fois cinq questions au plus, toutes facultatives : le nom à signer, ce qui a changé cette année dans ma façon de travailler, ce que j'ai appris, le projet dont je suis le plus fier (avec ses chiffres si j'en ai, et une commande que j'y ai tapée), ce que je veux pour l'an prochain. Ne devine rien sur ma vie, et n'invente pas d'histoire à partir de mes chiffres : la vidéo ne raconte que ce que je t'ai dit.

4. Écris le scénario. Copie exemples/demo.json en donnees.json, retire son champ « _lisezmoi », et remplace ses écrans par les miens : la démo montre les types d'écran, pas une trame à suivre. Choisis les écrans selon ce que mes mesures et mes réponses ont de plus parlant, 10 à 14 écrans, un chiffre par écran, des phrases courtes. Chaque chiffre affiché, notes comprises, vient d'une mesure de l'étape 2 ou de ce que je t'ai dit, et l'écran porte sa source dans « source » ; aucun autre chiffre. Si mes conversations ne remontent pas à janvier, dis depuis quand (« depuis septembre »). Donne à chaque écran à chiffre un visuel qui lui va (champ « visuel ») ; laisse les entrées tourner seules. N'écris un écran « terminal » qu'avec des lignes que je t'ai données, sinon prends un autre type. Les types, visuels et champs sont dans le README du dépôt. Montre-moi le scénario écran par écran et attends mon accord.

5. Vérifie. Lance node scripts/planche.mjs, ouvre sortie/planche.png et regarde chaque écran. Corrige chaque débordement signalé et chaque texte qui tient mal, relance, jusqu'à zéro débordement, puis montre-moi la planche.

6. Musique, si j'en veux. Demande-moi si j'ai une musique libre de droits. Si oui, copie-la dans musique/, lance node scripts/analyser-musique.mjs dessus, reporte son tempo dans « tempo », son fichier et son début dans « musique » de donnees.json, puis relance la planche : la durée des écrans a changé. La musique doit durer plus longtemps que la vidéo après son début ; sinon dis-le-moi.

7. Rends. Lance node scripts/rendre-video.mjs en tâche de fond, puis donne-moi le chemin de sortie/retro.mp4.

Rien ne sort de ma machine : les scripts ne sortent que des comptes, et tu ne mets dans la vidéo aucun nom de client, de dépôt privé ou de personne sans me le demander.
```

Compte de 15 à 30 minutes, surtout pour répondre aux questions ; le rendu d'une minute de vidéo prend une minute environ. Le résultat fait 1080 × 1350, au format 4:5 du fil LinkedIn et d'Instagram. Pour une autre année, change 2026 partout dans le prompt.

## Ce qu'il te faut

- **Claude Code**, et tes conversations sur cette machine.
- **Node 18** ou plus, et **git**.
- **ffmpeg** : `winget install Gyan.FFmpeg` sous Windows, `brew install ffmpeg` sur Mac, `sudo apt install ffmpeg` sous Linux.
- **Un navigateur Chromium** déjà installé : Chrome, Edge, Chromium ou Brave. Le rendu le pilote sans fenêtre par `playwright-core`, qui ne télécharge rien. Sans aucun de ces navigateurs, `npx playwright install chromium` en installe un.
- Une connexion au moment du rendu, pour charger la police depuis Google Fonts. Hors ligne, la police du système la remplace et le rendu le dit.

`npm run verifier` contrôle tout ça.

## Ce que mesurent les scripts

**`scripts/mesurer-conversations.mjs`** lit les transcripts que Claude Code garde sur ta machine, un fichier `.jsonl` par conversation dans `~/.claude/projects/`. Il compte :

- `conversations` : celles où tu as tapé au moins un message ; une tâche planifiée ou un script qui ouvre Claude Code sans toi va dans `conversationsSansMessage` ;
- `messagesTapes` : tes messages, sans les résultats d'outils ni les messages du système ;
- `heuresActives` : le temps où au moins une conversation tournait, en comptant les écarts de dix minutes au plus entre deux événements (`--pause` pour changer ce seuil). Deux conversations en parallèle ne comptent qu'une fois ; `heuresCumulees` les additionne ;
- `conversationsParMois` et `messagesParMois`, douze valeurs pour l'écran `barres`.

Une conversation reprise recopie son historique dans un nouveau fichier : chaque événement ne compte qu'une fois.

**Ta rétro ne remonte peut-être pas à janvier.** Claude Code efface les transcripts de plus de 30 jours, sauf réglage contraire (`cleanupPeriodDays` dans `~/.claude/settings.json`) ; depuis la version 2.1.248, il garde ceux des conversations ouvertes dans l'app Claude Desktop. Le champ `premiere` dit d'où partent tes chiffres : la vidéo doit le dire aussi (« depuis septembre »). Pour l'an prochain, mets `"cleanupPeriodDays": 400`.

**`scripts/mesurer-code.mjs`** parcourt les dépôts git d'un dossier (quatre niveaux) et lit leur historique par `git log --numstat`, sans ouvrir un seul fichier. Pour chaque année, il compte les commits et les lignes ajoutées, code d'un côté (`lignesCode`), documentation de l'autre (`lignesDoc`). Il écarte les fichiers de verrouillage, les fichiers minifiés, `dist/`, `build/`, `vendor/` et `node_modules/`, et ne compte pas JSON, YAML ni CSV. Un commit présent dans deux clones ne compte qu'une fois. Par défaut, seuls les commits signés de l'adresse de `git config --global user.email` comptent ; `--auteur` en donne une autre et se répète pour plusieurs adresses, `--tous-auteurs` les prend tous. `--dossier` est le dossier qui contient tes dépôts : s'il n'en trouve qu'un, le script le signale, parce que le compte est alors presque sûrement faux.

Les deux scripts écrivent leur résultat en JSON à l'écran, et dans un fichier avec `--sortie mesures/<nom>.json` ; `--help` rappelle leurs options. Les lignes ajoutées comprennent les réécritures : 100 lignes refaites trois fois en font 300.

## Le fichier de données

La vidéo vient tout entière de `donnees.json`, à la racine du dépôt : aucun texte ni chiffre n'est écrit dans le gabarit. Pars de `exemples/demo.json` et retire son champ `_lisezmoi`, qui ne sert qu'à la démo.

| Champ | Ce qu'il règle |
|---|---|
| `titre` | le titre de la page d'aperçu |
| `signature` | le texte en haut à gauche de chaque écran, sauf le dernier |
| `langue` | le format des nombres (`fr-FR` écrit 1 287) |
| `police` | une famille de [Google Fonts](https://fonts.google.com), chargée en 300 à 900 ; `null` pour la police du système |
| `couleurs` | les quatre fonds : `sombre`, `clair`, `accent`, `vif` |
| `tempo` | en battements par minute ; un écran dure deux mesures de quatre temps (4 s à 120), au moins 4 s |
| `musique` | `null`, ou `{ "fichier": "musique/piste.mp3", "debut": 1.36, "fondu": 2 }` |
| `ecrans` | la liste des écrans, dans l'ordre |

Chaque écran a un `type` et, au choix, `fond` (`sombre` par défaut), `mesures` (sa durée), `position` (`haut`, `centre`, `bas`), `entree` (voir plus bas) et `source`. La source dit d'où vient le chiffre de l'écran : elle s'affiche sous l'aperçu, jamais dans la vidéo, et un écran sans chiffre n'en a pas besoin. Dans tous les textes, `*des mots*` passent en couleur d'accent.

| Type | Ce qu'il montre | Ses champs |
|---|---|---|
| `titre` | l'ouverture : une ligne, un très grand mot qui défile aussi en filigrane derrière, une ligne | `haut`, `grand`, `bas`, `filigrane` (un autre mot, ou `false`) |
| `chiffre` | un grand chiffre qui monte jusqu'à sa valeur, avec son visuel | `valeur`, `prefixe`, `suffixe`, `texte`, `note`, `visuel` |
| `barres` | un grand chiffre et douze barres qui poussent, la plus haute en couleur | les champs de `chiffre`, `serie`, `etiquettes` |
| `code` | un grand chiffre sur des lignes de code qui défilent | les champs de `chiffre` |
| `kpis` | jusqu'à quatre petits chiffres | `titre`, `elements` (chacun : `valeur`, `suffixe`, `libelle`, `source`), `note` |
| `bascule` | une phrase barrée, puis celle qui la remplace | `titre`, `avant`, `apres` |
| `liste` | des étiquettes qui arrivent une à une | `titre`, `elements`, `note` |
| `terminal` | une fenêtre Claude Code dont les lignes s'affichent une à une | `titre`, `note`, `chemin`, `lignes` |
| `texte` | une à trois phrases | `kick` (petit surtitre), `lignes`, `taille`, `note`, `filigrane` (un signe géant derrière, comme `?`) |
| `fin` | le nom qui se dévoile, et une ligne | `grand`, `bas`, `note` |

Dans un `terminal`, une ligne qui commence par `>` ou `●` prend la couleur d'accent sur son premier signe, une ligne qui commence par `⎿` passe en gris.

**Les visuels d'un écran `chiffre`** (champ `visuel`), chacun fait pour une sorte de chiffre :

| Visuel | Ce qu'il dessine | Pour |
|---|---|---|
| `fil` | un fil de conversation qui défile derrière le chiffre, une bulle sur trois à toi | des conversations, des messages |
| `cadran` | un cadran dont l'aiguille fait quatre tours | des heures |
| `cases` | une case par unité sous le chiffre, qui se remplissent au rythme du compteur ; au-delà de 600, une case vaut un paquet, et la légende le dit | un compte jusqu'à quelques milliers |
| `parts` | une barre en parts à l'échelle, et sa légende ; champ `parts` : `[{ "valeur", "libelle" }]` | un total qui se découpe |
| `echelle` | deux barres à l'échelle, la base et la valeur ; champs `base` (1 par défaut) et `libelleBase` | un multiple (×8) |

**Les entrées.** Chaque écran entre à sa façon pendant que celui d'avant reste dessous. Le premier écran entre en `fondu` ; les suivants prennent tour à tour `cercle`, `montee`, `volet`, `cercle-bas`, `glisse`, `rideau-haut`, `boite`, `rond`, `descente`, `diagonale`, `glisse-gauche`, `volet-droite`, `fente`, `coin`, `rideau-bas`, `cercle-lent`, et deux écrans qui se suivent n'entrent jamais de la même façon. Le champ `entree` en impose une ; évite `fondu` entre deux écrans chargés, il mélange leurs textes. Les grands chiffres ont aussi leur entrée, à tour de rôle : montée, rebond, zoom arrière, glissé.

## Voir, vérifier, rendre

- `npm run apercu` sert le dépôt en local et donne l'adresse de l'aperçu : la vidéo joue en boucle dans ton navigateur, avec un bouton « Activer le son » si une musique est déclarée, et la source de chaque chiffre dessous.
- `node scripts/planche.mjs` photographie tous les écrans à leur état final dans `sortie/planche.png`, encadre en rouge ce qui déborde et le liste. `--instants 3.2,8` photographie aussi la vidéo à ces secondes.
- `node scripts/rendre-video.mjs` filme la page image par image, 30 images par seconde, et encode `sortie/retro.mp4` en H.264. `--de` et `--a` rendent un extrait, `--sans-musique` ignore la musique.
- `npm run demo` rend la démonstration de `exemples/demo.json` dans `sortie/demo.mp4`.

## Caler la vidéo sur une musique

Prends une musique que tu as le droit de publier : une piste libre de droits, ou celle que la plateforme te propose au moment de poster. `node scripts/analyser-musique.mjs musique/piste.mp3` estime son tempo (entre 80 et 160) et l'instant de son premier temps ; `--energie` montre en plus, seconde par seconde, où le son monte et retombe. Reporte `tempo` et `debut` dans `donnees.json` : chaque écran dure alors un nombre entier de mesures, et la vidéo part sur un temps. La durée de la vidéo change avec le tempo : relance la planche. Si la musique s'arrête avant la vidéo, le rendu le signale. Si le changement d'écran tombe à contretemps, essaie un des `autresDebutsPossibles`. Le rendu ajoute la musique, coupée à la longueur de la vidéo, avec un fondu de deux secondes à la fin.

## Ce qui reste chez toi

Les scripts lisent tes transcripts et ton historique git sur ta machine et n'envoient rien nulle part. Ils ne sortent que des comptes : aucun texte de message, aucun contenu de fichier. Tes chiffres (`donnees.json`, `mesures/`), ta musique et ta vidéo (`sortie/`) sont ignorés par git. Le seul appel réseau est celui de la police, vers Google Fonts, au moment de l'aperçu et du rendu.

## Plan du repo

| Dossier ou fichier | Nature | À quoi ça sert | État |
|---|---|---|---|
| `gabarit/` | scripts | `retro.html`, la page de la vidéo : lecteur 4:5, barre de stories, types d'écran et visuels ; les transitions tiennent dans un bloc CSS et dans la table `ENTREES` du script | vivant, session |
| `exemples/` | tables | `demo.json`, les données de la démonstration, fictives | vivant, session |
| `scripts/` | scripts | les mesures, l'analyse de la musique, la planche, l'aperçu et le rendu ; `scripts/lib/` le serveur local et la recherche du navigateur | vivant, session |
| `package.json`, `package-lock.json` | réglages | la seule dépendance, `playwright-core` | vivant, session |
| `README.md`, `LICENSE` | doc | ce mode d'emploi, et la licence MIT | vivant, session |
| `donnees.json`, `mesures/` | tables | tes données et tes mesures, créées chez toi, jamais versionnées | généré |
| `musique/` | copies de travail | ta musique, jamais versionnée | vivant, session |
| `sortie/` | livrables | la planche et la vidéo, jamais versionnées | généré |

## Licence

MIT. Fais-en ce que tu veux ; si tu postes ta rétro, dis d'où vient le gabarit.
