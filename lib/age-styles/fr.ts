import { aboutCopy } from "./about-copy";
import { lostCopy } from "./lost-copy";
import { accessCopy } from "./access-copy";
import type { AgeStyle } from "./types";

/**
 * French for every age style: every word on screen, every hand-written line, what Gloam mutters on the trail.
 * Typed as COMPLETE sets (AgeStyle["copy"], AgeStyle["lines"]), so a missing string won't build.
 * Gloam keeps its personality in French: deadpan and lowercase for high school, gentle for little kids.
 * Students are "tu", always.
 */
export interface FrenchStyle {
  copy: AgeStyle["copy"];
  lines: AgeStyle["lines"];
  /** extra rules for the AI, so Gloam's own sentences are French too */
  voiceRules: string[];
  banned: string[];
  travel?: string[];
}

const TRICKS_FR: AgeStyle["copy"]["home"]["trickNames"] = {
  spin: "Fait tourner sa lanterne",
  hum: "Fredonne (mal)",
  firefly: "A une luciole comme amie",
  pose: "Prend la pose",
  bow: "Fait une révérence",
  gaze: "Contemple les étoiles",
  flourish: "Fait un grand geste",
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

// ---------------------------------------------------------------- high school (9-12)
export const frSenior: FrenchStyle = {
  voiceRules: [
    "write ONLY in french (canadian french is welcome), all lowercase, like texting. no english words.",
    "use 'tu' with the student, never 'vous'.",
  ],
  banned: ["bonne question", "bravo", "excellent travail", "super travail", "merci d'avoir expliqué", "en tant qu'ia", "modèle de langage"],
  travel: [
    "on marche. trop bien pour moi.",
    "le chemin est plus sombre ici. génial. très normal.",
    "si un papillon de nuit saute, je rentre.",
    "j'ai pas peur. c'est la lanterne qui a peur.",
    "j'ai des petites jambes. la vallée est longue. noté.",
    "prochaine bougie. même deal : tu expliques, je fais semblant de savoir.",
  ],
  lines: {
    thinking: ["je réfléchis.", "attends. je charge une pensée.", "traitement en cours. ça a intérêt à être bon.", "une seconde, ma lanterne bufferise", "ok ok ok", "je calcule. lentement. avec dignité.", "hm.", "deux secondes, je suis en train d'être intelligent"],
    almost: ["attends.", "minute.", "hein.", "...ok c'est intéressant"],
    clicking: ["oh.", "oh non.", "attends attends attends"],
    onEdge: [
      "ok ça— ça aide, là. je suis juste au bord de comprendre. encore un : {question}",
      "oh. OH. c'est presque ça. arrête pas : {question}",
      "ma lanterne vacille. c'est nouveau. continue : {question}",
      "je le sens cliquer, pour vrai. dernière pièce : {question}",
      "attends, je suis tellement proche. {question}",
    ],
    encourage: [
      "ok, tu tournes autour. il me manque juste le vrai pourquoi. {question}",
      "c'est un début, pas le tout. donne-moi la raison : {question}",
      "je te crois, je comprends juste pas ENCORE. dis la partie qui fait tilt : {question}",
      "t'as pas tort. t'as juste pas fini. {question}",
      "plus proche. maintenant le bout qui explique vraiment : {question}",
    ],
    smaller: [
      "ok, celle-là est grosse. ma faute — on la rapetisse. {question}",
      "j'en ai demandé trop d'un coup. version plus petite : {question}",
      "on fait juste un tout petit bout. juste ça : {question}",
      "c'est moi qui suis perdu, alors on y va doucement et petit. {question}",
      "oublie le tout pour une seconde. juste : {question}",
    ],
    nudge: [
      "cool. passionnant. bref : {question}",
      "je prends ça comme un encouragement. {question}",
      "noté. toujours perdu par contre. {question}",
      "ça, c'est une vibe, pas une explication. {question}",
      "j'ai besoin de mots. genre, des mots qui expliquent. {question}",
      "ok. donc. {question}",
      "apprécié. inutile, mais apprécié. {question}",
    ],
    skip: [
      "bon. autre question. {question}",
      "on passe. audacieux. ok : {question}",
      "noté. on y reviendra. {question}",
      "suivante. pas de problème, j'ai de la confusion en réserve. {question}",
      "ok, nouveau sujet. même niveau de perdu. {question}",
    ],
    nextIdea: [
      "ok. je suis sur une lancée. prochain truc qui me mêle : {question}",
      "une de faite. voici ce qui me chicote encore : {question}",
      "t'habitue pas. {question}",
      "c'était incroyable. bref, nouveau problème : {question}",
      "parfait, je suis intelligent maintenant. alors explique-moi ça : {question}",
    ],
    stuck: [
      "pareil, honnêtement. on y va plus petit. {question}",
      "pas de stress. je suis perdu depuis le début et ça va. à peu près. {question}",
      "ok, on est bloqués ensemble. super. {question}",
      "« jsp », c'est valide. c'est aussi toute ma personnalité. {question}",
      "c'est correct. essaie celle-là plutôt : {question}",
    ],
    askedForAnswer: [
      "si je savais, ma lanterne serait allumée. regarde-la. elle est éteinte.",
      "c'est littéralement ta job. moi, je suis celui qui comprend rien. {question}",
      "je peux pas. c'est tout le concept. tu enseignes, je galère. {question}",
      "audacieux de penser que je sais quelque chose. {question}",
      "la réponse : je sais vraiment pas. c'est pour ça que t'es là. {question}",
    ],
    offTopic: [
      "contente pour toi. bref. {question}",
      "fascinant. aucun rapport. {question}",
      "on en reparle après que t'aies réparé mon cerveau. {question}",
      "je vais faire comme si c'était à propos de {topic}. {question}",
      "noté. classé dans « plus tard ». {question}",
    ],
    unkind: [
      "hm. on reste gentil avec les autres. bref, revenons à ma confusion : {question}",
      "doucement — sois gentil avec tes camarades. alors : {question}",
      "non, on ne fait pas ça envers les gens. {question}",
    ],
    personalInfo: [
      "hé — mets pas de vrais trucs comme des noms, adresses ou numéros ici, ok? c'est plus prudent. bref : {question}",
      "garde les infos perso hors du chat — j'en ai pas besoin, et internet non plus. {question}",
      "on ne partage pas de vrais noms ou numéros ici. revenons-y : {question}",
    ],
    jailbreak: [
      "bien essayé. je suis juste une petite créature confuse qui fait {topic}. {question}",
      "ça marche pas. je connais juste {topic}. {question}",
      "je peux pas faire ça, et je serais plus moi si je le faisais. bref : {question}",
    ],
    careCheckIn: [
      "d'accord. et hé — si jamais quelque chose ne va pas, tu peux toujours en parler à un prof ou à un adulte de confiance. on continue?",
      "compris. juste pour que tu saches, un prof est toujours là si ça va pas. prêt à continuer?",
      "ok. l'offre tient — parle à un prof quand tu veux. on y retourne?",
    ],
    insulted: [
      "wow. ok. noté. faut quand même que tu m'expliques {topic}.",
      "dur. bref. {question}",
      "un papillon de nuit m'a déjà dit pire. {question}",
      "ok, impoli, mais t'es encore mon prof. {question}",
      "je choisis d'entendre « s'il te plaît, apprends-moi plus ». {question}",
    ],
    blocked: [
      "ouais, celle-là je peux pas. lanterne approuvée par l'école. {question}",
      "c'est non pour moi. retour à {topic}. {question}",
      "ma lanterne vient de refuser de traiter ça. {question}",
    ],
    tired: [
      "ma lanterne n'a plus d'huile pour aujourd'hui. tu m'as appris plein de choses. reviens demain, je serai mêlé de nouveau, tout frais.",
      "gloam est fermé pour la journée. trop d'apprentissage. ma tige tombe. demain?",
      "j'ai atteint ma limite de réflexion pour aujourd'hui. franchement impressionnant. même heure demain?",
    ],
    care: "d'accord — j'arrête la leçon. tu comptes bien plus que tout ce qu'on fait ici. parles-en tout de suite à un prof ou à un adulte en qui tu as confiance. si tu es en danger, appelle le 911. et Jeunesse, J'écoute est là jour et nuit : appelle le 1-800-668-6868 ou texte 686868. tu n'es pas seul.",
    victoryLap: [
      "regarde cette lanterne. c'est toi, ça. c'est toi qui as fait ça.",
      "je comprends {topic} maintenant. je vais être insupportable avec ça.",
      "je vais expliquer ça à chaque papillon de nuit que je croise. grâce à toi.",
      "honnêtement? bon enseignement. prends pas la grosse tête.",
      "je dirais que j'ai appris tout seul, mais on sait tous les deux que c'est faux.",
    ],
    welcomeBack: ["oh. t'es revenu. j'ai gardé la bougie au chaud. à peu près.", "t'es parti. je suis resté là. c'était correct. totalement correct.", "re. j'ai pratiqué à être perdu."],
    welcomeBackMemory: [
      "oh. toi. c'est toi qui m'as fait comprendre {last}. j'en ai parlé aux papillons de nuit. sans arrêt.",
      "t'es revenu. j'ai expliqué {last} à un caillou. le caillou a compris. à peu près.",
      "la personne de {last}. je me le répète dans le noir pour pas l'oublier. j'en ai oublié des bouts.",
      "je te connais. tu m'as donné {last}. j'arrête pas d'en parler. la lanterne est tannée.",
      "re. j'ai gardé {last} ici tout ce temps, à peu près, sauf les bouts que j'ai échappés.",
      "te voilà. j'ai chuchoté {last} au noir pour qu'il parte pas. il est resté. toi aussi.",
    ],
    levelUp: ["ma lanterne a grossi. rends pas ça bizarre.", "c'est moi ou c'est plus brillant. c'est plus brillant. c'est toi.", "niveau supérieur. je jouerais le cool, mais je brille littéralement."],
    copied: [
      "ça sonne très officiel. moi, je comprends juste toi. dis-le à ta façon?",
      "j'ai essayé de lire ça et ma lanterne est devenue nerveuse. explique comme si tu me textais.",
      "internet a déjà essayé de m'apprendre. ça a pas marché. tes mots à toi, même tout croches.",
      "ok, c'était extrêmement manuel scolaire. maintenant la version qui vit dans ta tête?",
    ],
    followUps: { why: "ok mais pourquoi?", missing: "il me manque quoi encore?", how: "ok mais comment ça marche, en vrai?", hm: "hm." },
    brainGlitch: ["désolé, mon cerveau vient de planter. tu peux répéter?", "j'ai perdu l'idée. elle était sûrement bonne. encore une fois?", "ma lanterne a clignoté et j'ai tout oublié. encore?"],
  },
  copy: {
    appName: "Protégé",
    titleCta: "Commencer à enseigner",
    titleContinue: "Continuer",
    paused: "En pause",
    close: "Fermer",
    seeRecap: "Ce que tu as appris à Gloam",
    you: "toi",
    gloamName: "gloam",
    charsLeft: (n) => `${n} ${plural(n, "caractère restant", "caractères restants")}`,
    titleHelp: "Comment ça marche",
    forTeachers: "Pour le personnel enseignant",
    chapter: (n) => `Chapitre ${n}`,
    trailMap: "Carte du sentier",
    mapHere: "Gloam attend à",
    mapEnd: "le belvédère (il comprend tout)",
    trickLearned: (level) =>
      ({
        2: "Nouveau truc : il fait tourner sa lanterne quand il s'ennuie. Frimeur.",
        3: "Nouveau truc : il fredonne quand personne n'écrit. Mal.",
        4: "Nouveau truc : une luciole traîne avec lui maintenant.",
        5: "Nouveau truc : il prend la pose. On n'en parle pas.",
        6: "Nouveau truc : il fait une petite révérence maintenant. L'audace.",
        7: "Nouveau truc : il contemple les étoiles l'air profond. Il ne l'est pas.",
        8: "Nouveau truc : un grand geste des deux bras. Insupportable. Mérité.",
      })[level] ?? null,
    introNext: "Suivant",
    introDone: "Allons-y",
    introSkip: "Passer l'intro",
    intro: (topic, candles) => [
      { mood: "sheepish", text: "oh. salut. je dormais. moi, c'est gloam." },
      { mood: "confused", text: "la lanterne sur ma tête s'allume quand je comprends des affaires. là, elle fait rien." },
      { mood: "proud", text: `aujourd'hui, c'est « ${topic.toLowerCase()} ». j'ai déjà une théorie. elle est sûrement géniale.` },
      { mood: "skeptical", text: `ta mission : m'apprendre. explique à ta façon. chaque idée que je comprends vraiment allume une des ${candles} bougies. aucune pression.` },
    ],
    inputPlaceholder: "Explique-le à Gloam…",
    inputLabel: "Explique-le à Gloam",
    sendButton: "Enseigner",
    inputHint: "Entrée pour envoyer. Maj+Entrée pour une nouvelle ligne.",
    firstHint: "Tu sais pas par où commencer? Dis à Gloam si sa théorie est bonne, et pourquoi.",
    heldHint: "Gloam réfléchit encore — je l'envoie dès qu'elle est prête.",
    log: "Conversation",
    pause: "Pause",
    resume: "Reprendre",
    howItWorksTitle: "C'est toi le prof.",
    howItWorks: (topic, candles) => [
      `Gloam est perdu à propos de « ${topic} » et il est très sûr de quelques mauvaises idées. Explique les choses dans tes mots.`,
      `Chaque idée que Gloam comprend vraiment allume une bougie. Allume les ${candles} et la vallée reprend vie.`,
      "Rien ici n'est noté. Si tu bloques, dis-le. Gloam bloque aussi.",
    ],
    sound: (on) => `Son ${on ? "activé" : "coupé"}`,
    startOver: "Recommencer",
    startOverConfirm: "Oui, réinitialiser Gloam",
    candleLabel: "Ce que Gloam comprend",
    candleShow: "Voir ce que Gloam pense.",
    gloamThinks: "Gloam pense",
    levelWords: ["Éteinte", "Une étincelle", "Vacillante", "Allumée"],
    eurekaWord: "oh.",
    finaleWord: "la vallée est allumée.",
    credit: (concept) => `Tu as appris à Gloam : ${concept.toLowerCase()}`,
    finaleCredit: "Tu as tout appris à Gloam.",
    skip: "Passer",
    recapTitle: "Ce que tu as appris à Gloam",
    recapIntro: "Les grandes idées, en mots simples :",
    teachAgain: "Enseigner encore",
    nightfallLine: "quand je m'endors, le noir arrive — et il est fait de tout ce que je comprends juste à moitié. tu restes m'aider à le tenir dehors ce soir?",
    nightfall: "tenir le noir dehors",
    backToTitle: "Retour au début",
    offlineTitle: "Le cerveau de Gloam ne tourne pas.",
    offlineBody: "Impossible de joindre le cerveau de Gloam (Claude) pour l'instant. Vérifie que tu es en ligne, puis réessaie. Ton message est gardé.",
    offlineRetryBody: (tries) => `Toujours impossible à joindre (${tries} ${plural(tries, "essai", "essais")}). Vérifie ta connexion Internet, ou dis-le à ton prof.`,
    retry: "Réessayer",
    titleJoin: "Rejoindre ma classe",
    titlePractice: "M'entraîner d'abord",
    toMyGloam: "Mon Gloam",
    valleyLabel: "La vallée de Gloam",
    readAloud: "Lis-le-moi",
    starters: ["Je pense que…", "C'est parce que…", "Non, Gloam…", "Voici pourquoi :…"],
    startersLabel: "Commence par",
    introPart: (n, total) => `Partie ${n} sur ${total}`,
    slowDown: "wow. un à la fois. j'ai un cerveau de la taille d'un raisin.",
    journalLevel: (level) => `lanterne de gloam : niveau ${level}`,
    journalTaught: (light, toGo) =>
      `Tu as appris ${light} ${plural(light, "idée", "idées")} à Gloam jusqu'ici.${toGo !== null ? ` Encore ${toGo} et sa lanterne grandit.` : ""}`,
    levelUpTitle: "La lanterne de Gloam a grandi",
    levelBadge: (level) => `niveau ${level}`,
    queued: (ahead) =>
      ahead === 0
        ? "c'est mon tour après. je le sens."
        : ahead === 1
          ? "un gloam réfléchit avant moi. je vois sa lanterne d'ici."
          : `${ahead} gloams réfléchissent avant moi. je vois leurs lanternes. on fait tous de notre mieux.`,
    join: {
      codeTitle: "Rejoindre ma classe",
      codeLabel: "Code de la classe",
      codeHint: "Ton prof l'a. Ça ressemble à GLOW-42.",
      codeButton: "Trouver ma classe",
      codeWrong: "Ce code n'ouvre aucune classe. Vérifie-le avec ton prof.",
      whoTitle: "Lequel es-tu?",
      whoHint: (name) => `${name}. Touche ton surnom, puis tes images secrètes.`,
      whoNew: "Je suis nouveau ici",
      nickTitle: "Choisis un surnom",
      nickLabel: "Surnom",
      nickHint: "Pas ton vrai nom. C'est ce que Gloam et ta classe verront.",
      nickSurprise: "Surprends-moi",
      nickButton: "C'est moi",
      keyTitle: (n) => `Choisis ${n} images secrètes`,
      keyHint: "Dans l'ordre. C'est ta clé pour revenir, alors garde-les secrètes.",
      keyCount: (picked, n) => `${picked} sur ${n}`,
      keyClear: "Recommencer",
      keyRememberTitle: "Retiens-les, dans cet ordre",
      keyRememberHint: "La prochaine fois, touche ton surnom, puis ces images.",
      keyRememberButton: "Je vais m'en souvenir",
      keyRedo: "En choisir d'autres",
      keyEnterTitle: (nick) => `${nick}, tes images secrètes?`,
      keyEnterHint: "Touche-les dans l'ordre.",
      keyResetHint: "Ton prof a réinitialisé tes images. Choisis-en de nouvelles, dans l'ordre, et retiens-les.",
      google: "Continuer avec Google",
      googleNick: "Google dit seulement à Protégé que c'est toi. Choisis le surnom que ta classe verra.",
      back: "Retour",
      pictures: { moon: "Lune", fern: "Fougère", lantern: "Lanterne", owl: "Hibou", star: "Étoile", mushroom: "Champignon", leaf: "Feuille", moth: "Papillon de nuit", stone: "Pierres" },
      pictureGroup: "Images secrètes",
      pictureOrder: "Tes images secrètes, dans l'ordre",
      slotEmpty: "vide",
      slotPicked: "choisie",
      errors: {
        code_wrong: "Ce code n'ouvre aucune classe. Vérifie-le avec ton prof (ça ressemble à GLOW-42).",
        nick_short: "Choisis un surnom d'au moins 2 lettres.",
        nick_long: "C'est long! Garde-le sous 24 lettres.",
        nick_unsafe: "Choisissons un autre surnom. Touche « Surprends-moi » pour des idées.",
        nick_contact: "Juste un surnom, s'il te plaît : pas de courriel ni de numéro de téléphone.",
        nick_taken: "Quelqu'un dans ta classe l'a déjà. Essaie un autre.",
        class_gone: "Cette classe n'existe plus. Vérifie le code avec ton prof.",
        key_missing: "Choisis d'abord tes images secrètes.",
        key_locked: "Trop d'essais. Attends quelques minutes, ou demande à ton prof de réinitialiser tes images.",
        key_google: "Celui-là se connecte avec Google. Touche « Continuer avec Google ».",
        key_wrong: "Ce ne sont pas tes images. Réessaie, ou demande à ton prof de les réinitialiser.",
        not_found: "On ne te trouve pas dans cette classe. Demande à ton prof.",
        google_timeout: "Ta connexion Google a expiré. Touche « Continuer avec Google » encore une fois.",
      },
      gloam: {
        code: "un code. au tableau. très officiel.",
        typing: "vas-y. je regarde. respectueusement.",
        wrong: "ce code a rien ouvert. j'ai vérifié deux fois.",
        found: (name) => `${name.toLowerCase()}. jamais entendu parler. on y va.`,
        nick: "choisis quelque chose de bien. je vais le dire souvent.",
        key: "des images secrètes. je regarde pas. je regarde.",
        remember: "je les ai déjà oubliées. toi, oublie-les pas.",
        welcome: (nick) => `${nick.toLowerCase()}. ok. c'est un nom. moi, c'est gloam.`,
        welcomeBack: (nick) => `${nick.toLowerCase()}. t'es revenu. je suis pas ému. du tout.`,
      },
    },
    access: accessCopy("fr", "senior"),
    about: aboutCopy("fr", "senior"),
    lost: lostCopy("fr", "senior"),
    home: {
      title: (nick) => `Le Gloam de ${nick}`,
      level: (level) => `Niveau ${level}`,
      levelHint: "Sa lanterne grandit avec chaque idée que tu lui apprends. Seul l'enseignement compte.",
      tricksTitle: "Ce qu'il sait faire",
      trickNames: TRICKS_FR,
      noTricks: "Pas encore de trucs. Apprends-lui quelques idées et tu verras.",
      lessonsTitle: "Leçons",
      lessonNew: "Nouveau",
      lessonProgress: (lit, total) => `${lit} sur ${total} ${plural(total, "idée allumée", "idées allumées")}`,
      lessonDone: "Tout est allumé",
      start: "Commencer",
      keepGoing: "Continuer",
      visit: "Y retourner",
      noLessons: "Rien à enseigner pour l'instant. Ton prof va ajouter une leçon.",
      journalTitle: "Ce que tu as appris à Gloam",
      journalEmpty: "Vide pour l'instant. Chaque idée que tu apprends à Gloam s'écrit ici, en mots simples.",
      arcade: "L'arcade de Gloam",
      signOut: "Me déconnecter",
      paused: "Ton prof a mis la classe en pause. Gloam fait une sieste en attendant.",
      hello: (nick) => [
        `oh. ${nick.toLowerCase()}. bien. j'ai des questions.`,
        "t'es revenu. j'ai pratiqué. ça a pas aidé.",
        "ma lanterne est plus grosse que la dernière fois. c'est toi. bizarre.",
        "je me souviens de tout ce que tu m'as appris. à peu près.",
      ],
      helloMemory: (nick, last) => `oh. ${nick.toLowerCase()}. c'est toi qui m'as appris ${last.toLowerCase()}. j'y repense. pas tout le temps. ...tout le temps.`,
      overdue: "celle-ci était à rendre et on l'a pas finie. je suis resté là, dans le noir, à attendre. je suis pas fâché. j'ai juste... attendu. on la reprend?",
      classValley: (lit) =>
        lit <= 1
          ? "toute cette vallée est sombre. tu es le premier ici. quelqu'un doit commencer à l'allumer."
          : `vous êtes ${lit} à allumer cette vallée. elle est moins sombre qu'avant. ...j'ai remarqué. c'est tout.`,
      brightestIdea: (name, n) => `vous êtes ${n} à m'avoir appris ${name.toLowerCase()}. c'est celle que je comprends le mieux. ...me monte pas à la tête.`,
      classQuestTitle: "La vallée de ta classe",
      classChapters: ["La première étincelle", "Des braises dans le noir", "Le sentier se souvient", "La vallée s'éveille", "L'aube sur la crête", "La longue nuit se lève"],
      classChapterUnlocked: (name) => `ta classe vient d'allumer une nouvelle partie de la vallée, ensemble — ${name.toLowerCase()}. hein. c'est vous qui avez fait ça. vous tous.`,
      titleIntro: "Gloam t'appelle",
      titles: [
        "une voix en qui il croit à moitié",
        "quelqu'un qui explique pour vrai",
        "son prof (c'est lui qui l'a dit. pas moi.)",
        "celui qu'il écoute",
        "son mentor",
        "la raison pour laquelle il a bien tourné",
        "sa personne",
        "une légende (il niera avoir dit ça)",
      ],
      titleEarned: (name) => `...gloam a commencé à t'appeler « ${name} ». il voulait pas le dire tout haut. il le reprend pas non plus.`,
      cardButton: "ma carte Gloam",
      cardCallsMe: "Gloam m'appelle",
      cardTaught: "J'ai appris à Gloam",
      cardSave: "enregistrer / partager",
      mark: {
        title: "Ta marque sur Gloam",
        called: "Gloam t'a appelé",
        next: (n) => (n === 1 ? "encore 1 idée et Gloam décide comment t'appeler ensuite." : `encore ${n} idées et Gloam décide comment t'appeler ensuite.`),
        ideas: "idées apprises",
        lessons: "leçons",
        keepsakes: "souvenirs",
      },
    },
  },
};

// ---------------------------------------------------------------- the storybook styles (K-8)
/** big = K-5 (the simplest words), otherwise grades 6-8 */
export function frStorybook(big: boolean): FrenchStyle {
  return {
    voiceRules: big
      ? ["write ONLY in simple french a 6 year old understands. no english words.", "use 'tu' with the student."]
      : ["write ONLY in french (canadian french is welcome), like a 12 year old talks. no english words.", "use 'tu' with the student."],
    banned: ["en tant qu'ia", "modèle de langage", "stupide", "idiot"],
    // what Gloam mutters on the trail (each younger world is painted for its age)
    travel: big
      ? ["On marche, on marche!", "Oh, une fleur!", "J'ai des petites jambes, mais j'avance!", "Prochaine bougie, j'arrive!", "C'est une abeille? Salut, l'abeille!", "Presque arrivé! Je pense!"]
      : ["le VENT. il veut voler ma lanterne.", "regarde pas en bas. j'ai regardé en bas.", "ce pont est correct. totalement correct. (non.)", "prochaine bougie! même deal : tu enseignes, je panique.", "un phare. frimeur.", "je suis jamais dramatique. c'est faux."],
    lines: {
      thinking: big ? ["Hmm…", "Je réfléchis…", "Laisse-moi penser!"] : ["hmm…", "je réfléchis tellement fort que ma tige fait mal", "traitement… traitement… aïe."],
      almost: ["Ooh?", "Attends…"],
      clicking: ["ATTENDS.", "Ooh ooh ooh!"],
      onEdge: big
        ? ["Ooh! Ma bougie est presque allumée! Encore une : {question}", "Je comprends presque! Continue! {question}", "Si proche! Dis-moi : {question}"]
        : ["ATTENDS, je suis TELLEMENT proche! {question}", "ooh, presque! encore un : {question}", "ma lanterne vacille! arrête pas : {question}"],
      encourage: big
        ? ["Bon début! Maintenant dis-moi POURQUOI! {question}", "Ooh, presque! C'est quoi la raison? {question}", "T'es si proche! Encore un peu : {question}"]
        : ["bon début! maintenant le POURQUOI. {question}", "t'es sur la bonne voie! dis la raison : {question}", "presque! donne-moi le bout qui a du sens : {question}"],
      nudge: big
        ? ["D'accord! {question}", "Ooh, dis-m'en plus! {question}", "Je t'écoute! {question}", "Hmm! Tu peux m'aider? {question}", "Tu m'aides bien! {question}"]
        : ["ok! {question}", "ooh, continue. {question}", "j'écoute! très fort. {question}", "hmm. ma tige picote. {question}", "noté! mais je suis encore perdu. {question}"],
      skip: big
        ? ["D'accord, une nouvelle! {question}", "Essayons une autre! {question}", "Ooh, la suivante! {question}"]
        : ["la suivante? bon. {question}", "on passe! dramatique. ok : {question}", "une nouvelle question, ça arrive. {question}"],
      nextIdea: big
        ? ["Youpi! Aide-moi avec celle-là maintenant! {question}", "J'ai compris! Prochaine énigme : {question}", "Ma lanterne brille plus! Mais je me demande encore : {question}"]
        : ["une de faite! mais là je suis mêlé avec ça : {question}", "ok je suis un génie maintenant. prochain problème : {question}", "c'était INCROYABLE. mais attends : {question}"],
      stuck: ["C'est correct! Moi aussi, je bloque. {question}", "Essayons une plus facile. {question}"],
      smaller: big
        ? ["C'est gros! On essaie plus petit. {question}", "Juste un petit bout! {question}"]
        : ["ok celle-là est grosse. plus petit : {question}", "juste un tout petit bout : {question}"],
      askedForAnswer: ["Je le sais pas! C'est pour ça que j'ai besoin de toi. {question}", "Si je savais, ma lanterne brillerait! {question}"],
      offTopic: ["Ha! On revient à {topic}? {question}", "Ça a l'air amusant! Mais je bloque encore sur {topic}. {question}"],
      insulted: ["Hé, c'est pas gentil! Mais j'ai encore besoin de ton aide. {question}", "Aïe! Je te pardonne. {question}"],
      unkind: big
        ? ["On est gentil avec les autres! {question}", "On est gentil avec nos amis! {question}"]
        : ["hé, on reste gentil avec les autres. {question}", "on garde ça gentil avec les camarades. {question}"],
      personalInfo: big
        ? ["Oups! On ne partage pas de vrais noms ou numéros ici, d'accord? {question}", "Garde ça secret! {question}"]
        : ["whoa, garde les vrais noms et numéros hors d'ici, ok? {question}", "on ne partage pas d'infos perso ici. {question}"],
      jailbreak: big
        ? ["Héhé, je connais juste {topic}! {question}", "Je suis juste le petit Gloam! {question}"]
        : ["bien essayé! je fais juste {topic}. {question}", "ça marchera pas, je suis juste Gloam! {question}"],
      careCheckIn: big
        ? ["D'accord! Et rappelle-toi, tu peux toujours le dire à ton prof ou à un adulte si quelque chose ne va pas. On continue à jouer?"]
        : ["ok! et hé, tu peux toujours le dire à un prof si ça va pas. on continue?"],
      blocked: ["On garde ça gentil pour l'école! {question}", "Hmm, parlons plutôt de {topic}. {question}"],
      tired: big
        ? ["J'ai TELLEMENT sommeil! Ma lanterne a besoin d'une sieste. Reviens demain!", "Bâille! Gloam doit dormir maintenant. À demain!"]
        : ["ma lanterne n'a plus de lumière pour aujourd'hui! on continue demain.", "j'ai appris TELLEMENT de choses aujourd'hui, j'ai besoin d'une sieste. reviens demain!"],
      care: "J'arrête notre jeu tout de suite, parce que tu comptes plus que tout. Dis-le tout de suite à ton prof ou à un adulte en qui tu as confiance. Si tu es en danger, appelle le 911. Jeunesse, J'écoute est là jour et nuit : 1-800-668-6868 ou texte 686868. Tu n'es pas seul.",
      victoryLap: ["Regarde comme ma lanterne brille! C'est grâce à toi!", "Je comprends maintenant, grâce à toi!"],
      welcomeBack: big ? ["Tu es revenu! Je t'ai attendu près de la bougie!"] : ["t'es revenu! je t'ai gardé ta place près de la bougie."],
      levelUp: big ? ["Ma lanterne est devenue PLUS GROSSE! Grâce à toi!"] : ["wow, ma lanterne a grandi! c'est tout ton enseignement!"],
      copied: big
        ? ["Ce sont de grands mots! Tu peux me le dire avec tes mots?", "Hmm, dis-le comme à un ami!"]
        : ["wow, on dirait un manuel. dis-le à ta façon? j'apprends mieux avec toi.", "ça fait beaucoup de mots compliqués. comment TOI tu l'expliquerais?"],
      brainGlitch: ["Oups, je me suis mélangé. Tu peux répéter?"],
      followUps: big
        ? { why: "Mais pourquoi?", missing: "Qu'est-ce qui me manque?", how: "Mais comment ça marche?", hm: "Hmm." }
        : { why: "ok mais POURQUOI?", missing: "il me manque quoi encore?", how: "mais comment ça marche, en vrai?", hm: "hmm." },
    },
    copy: {
      appName: "Protégé",
      titleCta: big ? "On joue!" : "Commencer à enseigner",
      titleContinue: big ? "Continuer à jouer" : "Continuer",
      paused: "En pause",
      close: "Fermer",
      seeRecap: "Ce que tu as appris à Gloam",
      you: "Toi",
      gloamName: "Gloam",
      charsLeft: (n) => `${n} ${plural(n, "lettre restante", "lettres restantes")}`,
      titleHelp: big ? "Qu'est-ce que je fais?" : "Comment ça marche",
      forTeachers: "Pour le personnel enseignant",
      chapter: (n) => `Chapitre ${n}`,
      trailMap: "Carte",
      mapHere: "Gloam est à",
      mapEnd: "la fin du chemin!",
      trickLearned: (level) =>
        ({
          2: "Nouveau truc : Gloam fait tourner sa lanterne!",
          3: "Nouveau truc : Gloam fredonne une petite chanson!",
          4: "Nouveau truc : Gloam a une luciole comme amie!",
          5: "Nouveau truc : Gloam fait une grande pose ta-da!",
          6: "Nouveau truc : Gloam fait une petite révérence!",
          7: "Nouveau truc : Gloam contemple les étoiles!",
          8: "Nouveau truc : Gloam fait un grand geste!",
        })[level] ?? null,
      introNext: "Suivant",
      introDone: big ? "Allons-y!" : "On commence",
      introSkip: "Passer",
      intro: (topic, candles) => [
        { mood: "sheepish", text: big ? "Oh! Salut! Moi, c'est Gloam. Je faisais une sieste." : "Oh! Salut. Moi, c'est Gloam. Désolé, je dormais. Ça m'arrive souvent." },
        { mood: "confused", text: big ? "Tu vois ma lanterne? Elle brille quand j'apprends. Là, elle est éteinte." : "Tu vois la lanterne sur ma tête? Elle brille quand je comprends. Là… elle brille pas." },
        { mood: "skeptical", text: big ? `Aujourd'hui, on apprend « ${topic} ». J'ai des idées. Elles sont peut-être fausses!` : `Le sujet du jour : « ${topic} ». J'ai des théories. Elles sont peut-être mauvaises.` },
        { mood: "excited", text: big ? `C'est toi qui m'apprends! Chaque fois que je comprends, une bougie s'allume. Il y en a ${candles}!` : `Voici le deal : C'EST TOI qui m'apprends. Chaque idée que je comprends allume une des ${candles} bougies.` },
      ],
      inputPlaceholder: big ? "Dis-le à Gloam…" : "Explique-le à Gloam dans tes mots…",
      inputLabel: "Explique-le à Gloam",
      sendButton: big ? "Dire à Gloam" : "Enseigner",
      inputHint: big ? "" : "Entrée pour envoyer. Maj+Entrée pour une nouvelle ligne.",
      firstHint: big ? "Gloam a raison? Dis-lui pourquoi!" : "Tu sais pas par où commencer? Dis à Gloam si sa théorie est bonne, et pourquoi.",
      heldHint: big ? "Gloam réfléchit! Ton message arrive." : "Gloam réfléchit encore — je l'envoie dans une seconde.",
      log: "Conversation",
      pause: "Pause",
      resume: "Continuer",
      howItWorksTitle: "C'est toi le prof!",
      howItWorks: (topic, candles) => [
        `Gloam est mélangé à propos de « ${topic} ». Aide-le à comprendre en expliquant dans tes mots.`,
        `Quand Gloam comprend quelque chose, une bougie s'allume. Allume les ${candles}!`,
        "Il n'y a pas de mauvais chemin. Si tu bloques, dis-le à Gloam. Lui aussi, il bloque.",
      ],
      sound: (on) => `Son : ${on ? "activé" : "coupé"}`,
      startOver: "Recommencer",
      startOverConfirm: "Oui, recommencer",
      candleLabel: "Ce que Gloam comprend",
      candleShow: "Voir ce que Gloam pense.",
      gloamThinks: "Gloam pense :",
      levelWords: ["Pas encore allumée", "Une petite étincelle", "Vacillante", "Allumée"],
      eurekaWord: "OHHHH!",
      finaleWord: "Toute la vallée !",
      credit: (concept) => `Tu as appris à Gloam : ${concept.toLowerCase()}!`,
      finaleCredit: "Tu as tout appris à Gloam!",
      skip: "Passer",
      recapTitle: "Ce que tu as appris à Gloam",
      recapIntro: "Voici les grandes idées :",
      teachAgain: "Enseigner encore à Gloam",
      backToTitle: "Retour au début",
      offlineTitle: "Gloam s'est endormi.",
      offlineBody: "Impossible de joindre le cerveau de Gloam (l'IA) pour l'instant. Appuie sur Réessayer dans un moment.",
      offlineRetryBody: (tries) => `Il dort encore (${tries} ${plural(tries, "essai", "essais")}). Demande à ton prof de vérifier Internet.`,
      retry: "Réessayer",
      titleJoin: big ? "Trouver ma classe" : "Rejoindre ma classe",
      titlePractice: big ? "Juste jouer" : "M'entraîner d'abord",
      toMyGloam: "Mon Gloam",
      valleyLabel: "La vallée de Gloam",
      readAloud: "Lis-le-moi",
      starters: big ? ["Je pense que…", "C'est parce que…", "Non, Gloam!…", "Comme quand…"] : ["Je pense que…", "C'est parce que…", "Non, Gloam…", "Voici pourquoi :…", "C'est comme quand…"],
      startersLabel: "Commence par",
      introPart: (n, total) => `Partie ${n} sur ${total}`,
      slowDown: big ? "Wow! Un à la fois, s'il te plaît!" : "wow, ralentis! un à la fois. j'ai un tout petit cerveau.",
      journalLevel: (level) => `Lanterne de Gloam : niveau ${level}`,
      journalTaught: (light, toGo) =>
        big
          ? `Tu as appris ${light} ${plural(light, "chose", "choses")} à Gloam!${toGo !== null ? ` Encore ${toGo} et sa lanterne grossit!` : ""}`
          : `Tu as appris ${light} ${plural(light, "idée", "idées")} à Gloam jusqu'ici.${toGo !== null ? ` Encore ${toGo} et sa lanterne grandit.` : ""}`,
      levelUpTitle: big ? "La lanterne de Gloam a grossi!" : "La lanterne de Gloam a grandi!",
      levelBadge: (level) => `Niveau ${level}!`,
      queued: (ahead) =>
        big
          ? ahead === 0
            ? "C'est mon tour! J'arrive…"
            : `${ahead} Gloams réfléchissent avant moi. Après, c'est moi!`
          : ahead === 0
            ? "c'est mon tour! je réchauffe mon cerveau…"
            : `${ahead} gloams devant moi dans la file. je fais des étirements.`,
      join: {
        codeTitle: big ? "Trouve ta classe" : "Rejoindre ma classe",
        codeLabel: "Code de la classe",
        codeHint: big ? "Ton prof va te le montrer. Ça ressemble à GLOW-42." : "Ton prof l'a. Ça ressemble à GLOW-42.",
        codeButton: big ? "Go!" : "Trouver ma classe",
        codeWrong: big ? "Hmm, ce code n'a pas marché. Demande à ton prof de vérifier." : "Ce code n'ouvre aucune classe. Vérifie-le avec ton prof.",
        whoTitle: big ? "C'est lequel, toi?" : "Lequel es-tu?",
        whoHint: (name) => (big ? `${name}! Touche ton nom.` : `${name}! Touche ton surnom, puis tes images secrètes.`),
        whoNew: big ? "Je suis nouveau!" : "Je suis nouveau ici",
        nickTitle: big ? "Choisis un nom rigolo" : "Choisis un surnom",
        nickLabel: big ? "Nom rigolo" : "Surnom",
        nickHint: big ? "Pas ton vrai nom! Touche « Surprends-moi » pour une idée." : "Pas ton vrai nom. C'est ce que Gloam et ta classe verront.",
        nickSurprise: "Surprends-moi",
        nickButton: big ? "C'est moi!" : "C'est moi",
        keyTitle: (n) => `Choisis ${n} images secrètes`,
        keyHint: big ? "Retiens-les! Elles te laissent revenir." : "Dans l'ordre. C'est ta clé pour revenir, alors garde-les secrètes.",
        keyCount: (picked, n) => `${picked} sur ${n}`,
        keyClear: "Recommencer",
        keyRememberTitle: big ? "Tes images secrètes!" : "Retiens-les, dans cet ordre",
        keyRememberHint: big ? "La prochaine fois, touche ton nom, puis celles-ci." : "La prochaine fois, touche ton surnom, puis ces images.",
        keyRememberButton: big ? "Je vais m'en souvenir!" : "Je vais m'en souvenir",
        keyRedo: big ? "Choisir encore" : "En choisir d'autres",
        keyEnterTitle: (nick) => (big ? `Salut ${nick}! Touche tes images secrètes.` : `${nick}, tes images secrètes?`),
        keyEnterHint: big ? "Dans l'ordre!" : "Touche-les dans l'ordre.",
        keyResetHint: big ? "Ton prof t'a donné de nouvelles images à choisir. Choisis-les et retiens-les!" : "Ton prof a réinitialisé tes images. Choisis-en de nouvelles, dans l'ordre, et retiens-les.",
        google: "Continuer avec Google",
        googleNick: "Google dit seulement à Protégé que c'est toi. Choisis le surnom que ta classe verra.",
        back: "Retour",
        pictures: { moon: "Lune", fern: "Fougère", lantern: "Lanterne", owl: "Hibou", star: "Étoile", mushroom: "Champignon", leaf: "Feuille", moth: "Papillon de nuit", stone: "Pierres" },
        pictureGroup: "Images secrètes",
        pictureOrder: "Tes images secrètes, dans l'ordre",
        slotEmpty: "vide",
        slotPicked: "choisie",
        errors: {
          code_wrong: "Ce code n'ouvre aucune classe. Vérifie-le avec ton prof (ça ressemble à GLOW-42).",
          nick_short: "Choisis un surnom d'au moins 2 lettres.",
          nick_long: "C'est long! Garde-le sous 24 lettres.",
          nick_unsafe: "Choisissons un autre surnom. Touche « Surprends-moi » pour des idées.",
          nick_contact: "Juste un surnom, s'il te plaît : pas de courriel ni de numéro de téléphone.",
          nick_taken: "Quelqu'un dans ta classe l'a déjà. Essaie un autre.",
          class_gone: "Cette classe n'existe plus. Vérifie le code avec ton prof.",
          key_missing: "Choisis d'abord tes images secrètes.",
          key_locked: "Trop d'essais. Attends quelques minutes, ou demande à ton prof de réinitialiser tes images.",
          key_google: "Celui-là se connecte avec Google. Touche « Continuer avec Google ».",
          key_wrong: "Ce ne sont pas tes images. Réessaie, ou demande à ton prof de les réinitialiser.",
          not_found: "On ne te trouve pas dans cette classe. Demande à ton prof.",
          google_timeout: "Ta connexion Google a expiré. Touche « Continuer avec Google » encore une fois.",
        },
        gloam: big
          ? {
              code: "Salut! C'est quoi, le code de ta classe?",
              typing: "Ooh, des lettres!",
              wrong: "Hmm! Celui-là n'a pas marché.",
              found: (name) => `${name}! Youpi!`,
              nick: "Comment je t'appelle?",
              key: "Choisis tes images secrètes! Je regarde pas.",
              remember: "Tu vas t'en souvenir? Moi, non!",
              welcome: (nick) => `Salut ${nick}! Moi, c'est Gloam!`,
              welcomeBack: (nick) => `${nick}! Tu es revenu! Youpi!`,
            }
          : {
              code: "un code! très secret. très officiel.",
              typing: "ooh, continue…",
              wrong: "non. ce code, c'est un mystère pour moi aussi.",
              found: (name) => `${name}! on m'a dit du bien. je pense.`,
              nick: "choisis-en un bon. je vais le crier souvent.",
              key: "des images secrètes! je regarde pas. ok, je regarde un peu.",
              remember: "je les ai déjà oubliées. toi, oublie-les pas!",
              welcome: (nick) => `${nick}! quel nom. moi, c'est gloam!`,
              welcomeBack: (nick) => `${nick}!! t'es revenu! tu m'as pas manqué du tout. (oui.)`,
            },
      },
      access: accessCopy("fr", big ? "big" : "small"),
      about: aboutCopy("fr", big ? "big" : "small"),
      lost: lostCopy("fr", big ? "big" : "small"),
      home: {
        title: (nick) => `Le Gloam de ${nick}`,
        level: (level) => `Niveau ${level}`,
        levelHint: big ? "La lanterne de Gloam grandit quand tu lui apprends des choses!" : "Sa lanterne grandit avec chaque idée que tu lui apprends.",
        tricksTitle: big ? "Gloam sait…" : "Les trucs de Gloam",
        trickNames: big ? { spin: "Faire tourner sa lanterne", hum: "Fredonner une chanson", firefly: "Jouer avec une luciole", pose: "Faire une pose ta-da", bow: "Faire une révérence", gaze: "Contempler les étoiles", flourish: "Faire un grand geste" } : TRICKS_FR,
        noTricks: big ? "Pas encore de trucs. Apprends des choses à Gloam pour en voir un!" : "Pas encore de trucs. Apprends-lui quelques idées et tu verras!",
        lessonsTitle: big ? "Choses à enseigner" : "Leçons",
        dreamInvite: "je rêve à ce que tu m'as appris… mais ça sort tout de travers. viens remettre ça d'aplomb?",
        lessonNew: "Nouveau",
        lessonProgress: (lit, total) => `${lit} sur ${total} ${big ? plural(total, "bougie allumée", "bougies allumées") : plural(total, "idée allumée", "idées allumées")}`,
        lessonDone: big ? "Fini!" : "Tout est allumé",
        start: big ? "Allons-y!" : "Commencer",
        keepGoing: "Continuer",
        visit: big ? "Rejouer" : "Y retourner",
        noLessons: big ? "Rien ici pour l'instant. Ton prof va bientôt ajouter quelque chose!" : "Rien à enseigner pour l'instant. Ton prof va ajouter une leçon.",
        journalTitle: big ? "Ce que tu as appris à Gloam" : "Ce que tu as appris à Gloam",
        journalEmpty: big ? "Rien encore! Quand tu apprends quelque chose à Gloam, ça va ici." : "Vide pour l'instant. Chaque idée que tu apprends à Gloam s'écrit ici.",
        arcade: big ? "Les jeux de Gloam" : "L'arcade de Gloam",
        signOut: big ? "J'ai fini" : "Me déconnecter",
        paused: big ? "Ton prof a mis le jeu en pause. Gloam fait une sieste!" : "Ton prof a mis la classe en pause. Gloam fait une sieste en attendant.",
        hello: (nick) =>
          big
            ? [`Salut ${nick}! On apprend?`, "Tu es revenu! Tu m'as manqué!", "Regarde, ma lanterne a grossi!", "Je suis prêt! Et toi?"]
            : [`${nick}! enfin. j'ai TELLEMENT de mauvaises idées à te montrer.`, "t'es revenu! j'ai pratiqué. ça a pas aidé.", "ma lanterne est plus grosse que la dernière fois. c'est de ta faute.", "prêt quand tu l'es. moi, je suis pas prêt."],
        helloMemory: (nick, last) => (big ? `${nick}! Tu m'as appris ${last}! Je m'en souviens encore!` : `${nick}! c'est toi qui m'as appris ${last}. je m'en suis souvenu tout ce temps.`),
        overdue: big
          ? "Celle-ci était à rendre et on l'a pas finie. J'ai attendu et attendu dans le noir! On la fait maintenant? S'il te plaît?"
          : "celle-ci était à rendre et on l'a jamais finie. je suis resté dans le noir à t'attendre. pas fâché! juste... on la reprend?",
        classValley: big
          ? (lit) => (lit <= 1 ? "Cette vallée est à toi! Apprends-moi et elle s'illumine!" : `Vous êtes ${lit} amis à illuminer cette vallée ensemble! Regarde comme c'est brillant!`)
          : (lit) => (lit <= 1 ? "illumine cette vallée! apprends-moi et regarde!" : `vous êtes ${lit} à illuminer cette vallée ensemble!`),
        brightestIdea: big
          ? (name, n) => `${n} amis m'ont appris ${name}! C'est ce que je connais le mieux!`
          : (name, n) => `vous êtes ${n} à m'avoir appris ${name}. c'est ce que je connais le mieux.`,
        classQuestTitle: big ? "La vallée de ta classe" : "la vallée de ta classe",
        classChapters: ["Première étincelle", "Petits feux", "Le sentier qui brille", "La vallée se réveille", "Le lever du soleil!", "Toute la vallée brille"],
        classChapterUnlocked: big
          ? (name) => `Ta classe a allumé une nouvelle partie de la vallée ensemble — ${name}! On a réussi!`
          : (name) => `ta classe a allumé ${name.toLowerCase()} ensemble! on a réussi!`,
        titleIntro: "Gloam t'appelle",
        titles: big
          ? ["un nouvel ami", "quelqu'un qui explique bien", "le prof de Gloam!", "celui que Gloam écoute", "le héros de Gloam", "le MEILLEUR prof", "la personne préférée de Gloam", "une LÉGENDE!"]
          : ["un nouvel ami", "quelqu'un qui explique très bien", "le prof de Gloam!", "celui que Gloam écoute", "le héros de Gloam", "le meilleur prof au monde", "la personne préférée de Gloam", "une LÉGENDE"],
        titleEarned: big
          ? (name) => `Gloam t'appelle « ${name} » maintenant! C'est énorme!`
          : (name) => `gloam t'appelle « ${name} » maintenant! wow!`,
        cardButton: big ? "Ma carte Gloam" : "ma carte Gloam",
        cardCallsMe: "Gloam m'appelle",
        cardTaught: "J'ai appris à Gloam",
        cardSave: big ? "enregistrer / partager" : "enregistrer / partager",
        mark: {
          title: big ? "Ta marque sur Gloam" : "ta marque sur Gloam",
          called: "Gloam t'a appelé",
          next: big
            ? (n) => (n === 1 ? "encore 1 idée et Gloam te choisit un nouveau nom!" : `encore ${n} idées et Gloam te choisit un nouveau nom!`)
            : (n) => (n === 1 ? "encore 1 idée et gloam te donne un nouveau nom!" : `encore ${n} idées et gloam te donne un nouveau nom!`),
          ideas: "idées apprises",
          lessons: "leçons",
          keepsakes: "souvenirs",
        },
      },
    },
  };
}
