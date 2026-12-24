# La vie privée, en bref

Pour les élèves, les familles et le personnel enseignant. Tous les détails sont dans
l'[inventaire des données](board/data-inventory.html) (en anglais).

## L'essentiel

- **Les élèves utilisent un surnom**, pas leur nom, et se connectent avec des images secrètes. Aucun courriel,
  date de naissance, photo ni adresse n'est recueilli.
- **Protégé est un site Web, et ses renseignements sont gardés en ligne.** Les classes, les leçons, les surnoms
  et ce que les élèves ont appris à Gloam sont stockés dans la base de données de Protégé (Turso, au Canada), et
  l'application fonctionne sur Vercel, aussi au Canada. Rien n'est gardé sur les ordinateurs de l'école.
- **Le cerveau de Gloam, c'est Claude**, une IA créée par Anthropic, qui fonctionne aux États-Unis. De la **7e à
  la 12e année**, quand Gloam répond, ce qu'un élève a écrit — jamais son surnom ni rien qui dise qui il est — est
  envoyé à Claude. On dit aux élèves que Gloam est une IA, avec des mots de leur âge.
- **De la maternelle à la 6e année, aucune IA n'enseigne jamais à un enfant.** Ces classes plus jeunes
  fonctionnent avec du contenu que l'enseignant — un adulte — prépare et approuve à l'avance : les questions de
  Gloam, ses réponses et ses drôles d'erreurs sont toutes écrites avant la leçon, et en classe **les mots de
  l'enfant sont compris et répondus par du code, jamais par Claude.** La seule exception est la **sécurité** :
  chaque message est aussi vérifié par une analyse de sécurité par IA — danger, intimidation ou renseignements
  personnels — uniquement pour protéger l'enfant et alerter son enseignant, **jamais pour enseigner ni écrire la
  réponse de Gloam.** (Claude aide aussi l'*enseignant* à rédiger la leçon avant la classe.)
- **Ce qu'un élève écrit à Gloam** de la 7e à la 12e année est vu par lui et par son enseignant, et envoyé à
  Claude pour que Gloam puisse répondre. Ce n'est jamais vendu, partagé ni utilisé pour de la publicité.
- **Les bougies de Gloam** sont une estimation de la qualité d'une explication, jamais une note. Le personnel
  enseignant peut les corriger.
- **Rien ne suit personne.** Il n'y a aucun outil d'analyse, publicité, traceur ni script tiers.
- **Les renseignements sont effacés** selon la règle du conseil scolaire (par défaut, un an après la dernière
  utilisation d'une classe).
- **Vous pouvez demander** à voir, à corriger ou à effacer les renseignements d'un élève. Demandez-le à
  l'enseignant, qui peut tout télécharger en un seul fichier, les corriger ou les effacer.

## Ce qui va à Claude

Quand un élève de la **7e à la 12e année** écrit à Gloam, Protégé envoie à Claude la leçon, les consignes de
Gloam, et ce que l'élève a écrit, avec les derniers échanges de la conversation. Il n'envoie **jamais** le surnom
de l'élève ni rien qui dise qui il est. **De la maternelle à la 6e année, l'enseignement de Gloam n'appelle
jamais Claude** — les mots de l'enfant sont jugés et répondus par du code, car l'enseignant a préparé et approuvé
toute la part de Gloam à l'avance. La seule fois où le message d'un plus jeune enfant atteint Claude, c'est pour
une **analyse de sécurité** : seul le message (jamais un nom ni un identifiant) est vérifié pour danger,
intimidation ou renseignements personnels, afin de protéger l'enfant et d'alerter son enseignant — jamais pour
enseigner. Quand un enseignant ajoute une leçon (à n'importe quelle année), Claude reçoit le texte choisi dans ses
notes — c'est l'enseignant, un adulte, qui utilise l'outil avant la classe.

Anthropic n'utilise pas ce que Protégé lui envoie pour entraîner son IA.

## Les fichiers de leçon

Quand un enseignant ajoute un fichier PDF, PowerPoint ou Word, son texte est lu dans son propre navigateur et le
fichier lui-même n'est jamais téléversé. Si le fichier contient des **schémas, graphiques ou photos** — ou si un
enseignant prend une photo d'une leçon, du tableau ou d'une page de manuel, ces images sont envoyées à Claude
pour que Gloam lise ce qu'elles montrent. Seuls les images et le texte choisi sont envoyés, rien qui identifie un
élève, et Anthropic ne s'en sert pas pour entraîner son IA.

## La dictée vocale

Quand un élève appuie sur le micro, son propre appareil transforme sa voix en mots. L'enregistrement n'est
jamais gardé ni envoyé ailleurs, ni à Protégé ni à une entreprise de reconnaissance vocale. Si un appareil ne
peut pas le faire lui-même, le micro n'apparaît pas. Les mots apparaissent dans la boîte de l'élève pour qu'il
puisse les corriger avant d'envoyer.

## La lecture à voix haute

La lecture à voix haute utilise les voix déjà présentes sur l'appareil de l'élève. Ce qu'elle lit n'est jamais
envoyé ailleurs pour être prononcé.

## Les réglages d'accessibilité

Les élèves peuvent choisir des réglages comme un texte plus gros, la lecture à voix haute ou une police adaptée
à la dyslexie. Ces choix peuvent révéler quelque chose de personnel : un enseignant ne voit donc jamais ce qu'un
élève a choisi pour lui-même. Il voit seulement les mesures d'adaptation qu'il a lui-même activées.

## Google

Seulement si un enseignant l'active pour une classe, les élèves peuvent se connecter avec leur compte Google de
l'école. Protégé garde alors seulement un numéro de compte brouillé : aucun nom, courriel ni photo.

## Ce site Web

Ce site offre de l'information, et la page où les élèves tapent le code de leur classe (/fr/j). Cette page trouve
leur classe et ne garde rien de ce qu'ils tapent. Le site n'a ni témoins (cookies), ni connexion, ni outil d'analyse, ni publicité, ni traceur, et il ne charge
rien depuis d'autres sites. Il retient une seule chose, sur votre propre appareil seulement : si vous avez
activé la voix de Gloam.

Il fait partie de Protégé, hébergé par Vercel. Comme tout hébergeur, Vercel voit l'adresse Internet des
visiteurs, pour pouvoir livrer les pages et bloquer les attaques.

## Des questions?

Adressez-vous à votre enseignant ou à votre école. Les écoles trouveront tout ce dont leur responsable de la vie
privée a besoin dans la [trousse pour les conseils scolaires](board/README.html) (en anglais).

Pour une demande concernant la vie privée ou les données — consulter, corriger ou supprimer les
renseignements d'un élève, ou savoir comment les données sont traitées — écrivez à
**[privacy@protegedu.com](mailto:privacy@protegedu.com)**.
