import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Purple belt — JavaScript data.
 * A kid who just learned OBJECTS & PROPERTIES teaches Gloam. Gloam keeps a player's info in five loose variables
 * that keep drifting apart. Senior age style (dry, lowercase).
 */
export const objects: LessonBlueprint = {
  id: "objects",
  ageStyle: "senior",
  grade: 8,
  topic: "JavaScript objects",
  topicWords: ["object", "property", "key", "value", "dot", "player", "field", "name", "health", "group", "javascript", "access", "set", "curly", "braces"],
  title: "Grouping related data: objects",
  subject: "Coding — JavaScript objects and properties",
  opener:
    "so my player has a name, health, x, y, and a score. that's five loose variables: playerName, playerHealth, playerX, playerY, playerScore. then i made a second player and now there are ten. they keep getting mixed up. i gave the enemy the player's health once. ...there's a way to keep a thing's stuff together, isn't there.",
  concepts: [
    {
      id: "group",
      name: "An object groups related values",
      truth:
        "An object bundles related values under one name, each with a label (a key): 'let player = { name: \"Ivy\", health: 100, score: 0 }'. One object holds everything about the player instead of five loose variables.",
      misconception: "A player's data has to live in separate variables; there's no way to keep it together.",
      misconceptions: [
        { id: "loose-variables", label: "data stays loose", belief: "related values can only be separate variables, never bundled" },
        { id: "object-is-array", label: "an object is just an array", belief: "an object is the same as an array; the labels don't matter" },
      ],
      beliefs: [
        "playerName, playerHealth, playerX... that's just how you store a player's stuff. a pile of variables.",
        "an object can hold all of it — name, health, score — under one 'player'?",
        "so 'player = { name: ..., health: ..., score: ... }' keeps a thing's stuff together?",
        "an object bundles related values under one name, each with a key — player = { name, health, score }. one tidy thing instead of five loose variables that kept drifting apart. the enemy will never get the player's health again.",
      ],
      questions: [
        "how would you keep a player's name, health, and score together in ONE thing?",
        "what's the problem with storing a player as five separate variables?",
        "what's the point of giving each value a label like 'health'?",
      ],
      scaffold: "tiny one: an object holds one value, or several related values under one name?",
      spar: "i have playerName, playerHealth, playerX as separate variables. explain what one 'player' object gives me that the loose variables don't.",
      chapter: { title: "Five Loose Variables", tease: "gloam keeps a player in five scattered variables. one wandered off and joined an enemy. an object would have held them together." },
      giveaways: ["object", "groups values", "under one name", "bundle", "keeps them together", "related data"],
      evidence: ["object", "group", "bundle", "together", "property", "key", "value", "under one", "related", "curly", "braces"],
      recap:
        "An object bundles related values under one name, each with a label (a key): 'let player = { name: \"Ivy\", health: 100, score: 0 }'. One object holds everything about the player instead of five loose variables.",
      notebook: {
        right: ["an object groups related values under one name.", "each value has a label, called a key."],
        wrong: "a player's data has to live in separate variables; it can't be kept together.",
      },
      whatIf: {
        scenario: "what if each enemy has a type, health, and speed?",
        truth: "Make each one an object: '{ type: \"goblin\", health: 30, speed: 2 }' — all its data stays bundled together.",
        misconception: "Keep goblinType, goblinHealth, goblinSpeed as separate variables.",
      },
    },
    {
      id: "access",
      name: "Reach a property with a dot",
      truth:
        "You read or set one value inside an object with its key, using a dot: 'player.health' is the health, and 'player.health = 90' changes it. The dot points at one property inside the object.",
      misconception: "Once values are in an object you can't get at a single one of them.",
      misconceptions: [
        { id: "cant-reach", label: "can't reach a property", belief: "bundling values into an object means you can't read a single one" },
        { id: "dot-is-method", label: "the dot only calls functions", belief: "a dot after an object only runs a function, it can't read a value" },
      ],
      beliefs: [
        "ok but now everything's mushed in the object. how do i get JUST the health back out?",
        "'player.health' — the dot — reaches into the object and gets the health?",
        "so 'player.health' reads it, and 'player.health = 90' changes just that one?",
        "the dot reaches one property — player.health reads it, player.health = 90 sets it. the object isn't a sealed box; the dot opens exactly the drawer i want.",
      ],
      questions: [
        "with your player object, how would you read just the player's health?",
        "how do you get a single value back out of an object?",
        "how would you change the player's health to 90 inside the object?",
      ],
      scaffold: "small one: to read one value from an object, you use a dot and its key — true or false?",
      spar: "i bundled my player into an object and now can't read its score. explain how the dot gets one property back out.",
      chapter: { title: "Open One Drawer", tease: "gloam put everything in the object and now can't find the health. the dot was the handle the whole time." },
      giveaways: ["dot", "player.health", "dot notation", "reach the property", "access with a dot", "key after a dot"],
      evidence: ["dot", "property", "key", ".", "access", "read", "set", "player.", "reach", "value", "get"],
      recap:
        "You read or set one value inside an object with its key, using a dot: 'player.health' is the health, and 'player.health = 90' changes it. The dot points at one property inside the object.",
      notebook: {
        right: ["'player.health' reads one property from an object.", "'player.health = 90' changes just that property."],
        wrong: "once values are in an object you can't get at a single one.",
      },
      whatIf: {
        scenario: "what if the player takes damage and their health should drop by 10?",
        truth: "Change that one property: 'player.health = player.health - 10' — the dot reaches the health inside the object.",
        misconception: "You'd have to rebuild the whole object to change the health.",
      },
    },
    {
      id: "objects-in-arrays",
      name: "Many objects fit in one array",
      truth:
        "You can put objects inside an array — 'let enemies = [ {type:\"goblin\", hp:30}, {type:\"slime\", hp:10} ]' — so each item keeps its own bundled data, and you can loop over them, reaching each one's properties with the dot.",
      misconception: "An array can only hold simple values like numbers or text, not whole objects.",
      misconceptions: [
        { id: "only-simple", label: "arrays hold only simple values", belief: "an array can only store numbers or strings, not objects" },
        { id: "merges-data", label: "the data merges", belief: "putting objects in an array mixes all their properties together" },
      ],
      beliefs: [
        "an array holds numbers or words. a whole object with its own stuff? in an array? that can't be allowed.",
        "i can put objects in an array, and each keeps its own name and health?",
        "so i loop the array and use 'enemy.hp' on each one to reach that enemy's health?",
        "an array can hold whole objects — each keeps its own bundled data. i loop over them and reach each one's properties with the dot. this is how a real game tracks a whole swarm of different enemies.",
      ],
      questions: [
        "how would you store ten enemies, each with its own type and health?",
        "can an array hold whole objects, or only plain numbers and text?",
        "in a loop over enemy objects, how do you read the current enemy's health?",
      ],
      scaffold: "quick one: can an array hold whole objects, or only simple values like numbers?",
      spar: "i want each enemy to carry its own type and health in one array. explain how an array of objects does that.",
      chapter: { title: "A Swarm Of Objects", tease: "gloam just learned an array can hold whole objects. it is building an entire bestiary and is a little emotional about it." },
      giveaways: ["array of objects", "objects in an array", "each keeps its own", "loop over objects", "list of objects", "dot on each"],
      evidence: ["array", "objects", "each", "own", "loop", "dot", "property", "list", "enemy.", "hold", "inside"],
      recap:
        "You can put objects inside an array, so each item keeps its own bundled data, and you can loop over them, reaching each one's properties with the dot. That's how a game tracks a whole set of different things.",
      notebook: {
        right: ["an array can hold whole objects, each with its own data.", "loop over them and use the dot to reach each one's properties."],
        wrong: "an array can only hold simple values like numbers or text, not objects.",
      },
      whatIf: {
        scenario: "what if every coin should remember its own position and value?",
        truth: "Make each coin an object with x, y, and value, and keep them all in one 'coins' array — each coin carries its own data.",
        misconception: "Store the coins' positions and values in separate parallel arrays and hope they stay lined up.",
      },
    },
  ],
  sequence: {
    conceptId: "access",
    cards: ["your player's data is scattered in five variables", "you bundle it: player = { name, health, score }", "you read one value with a dot: player.health", "you change it: player.health = 90", "you can even keep many such objects in an array"],
    why: "An object groups related values under keys, the dot reaches any one property, and arrays can hold whole objects — so a player's data stays together and a whole swarm each keeps its own.",
  },
  storyBeats: [
    "the valley is dark. five loose variables drift apart in the cold.",
    "a little light. they gathered into one object with their names.",
    "the hills are catching the light. the dot reaching each property.",
    "the whole valley is waking up, a swarm of objects each whole.",
    "every candle is lit. everything's data stays with it now.",
  ],
  finale:
    "ok. i get objects. bundle related values under keys, reach one with a dot, and keep many in an array. my five loose variables are one tidy player. the enemy never gets the player's health again. you're a good teacher.",
};
