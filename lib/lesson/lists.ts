import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Green belt, block coding
 * (the capstone of blocks before JavaScript). A kid who just learned LISTS teaches Gloam. Gloam made a separate
 * variable for every single enemy and has thirty of them. Senior age style (dry, lowercase).
 */
export const lists: LessonBlueprint = {
  id: "lists",
  ageStyle: "senior",
  grade: 8,
  topic: "lists",
  topicWords: ["list", "array", "item", "add", "remove", "index", "position", "first", "last", "collection", "group", "enemy", "store", "many", "block"],
  title: "Holding many things in one list",
  subject: "Coding — lists",
  opener:
    "so i have enemy1, enemy2, enemy3... i'm up to enemy30. each one is its own variable. when i want to do something to all of them i write it thirty times. i've named a variable 'enemy27'. that can't be right. ...can it.",
  concepts: [
    {
      id: "collection",
      name: "A list holds many values under one name",
      truth:
        "A list (or array) is one variable that holds many values in order — instead of enemy1, enemy2, enemy3, you have one list called 'enemies' with all of them inside it.",
      misconception: "Each thing needs its own separate variable; you can't put more than one value in a variable.",
      misconceptions: [
        { id: "one-per-variable", label: "one value per variable", belief: "a variable holds one value, so many things need many variables" },
        { id: "list-is-text", label: "a list is just text", belief: "a list is one string with commas, not a real collection" },
      ],
      beliefs: [
        "each enemy is a variable. thirty enemies, thirty variables. that's just how many there are.",
        "wait, one variable can hold... all of them? a whole bunch of values?",
        "so 'enemies' is one list, and enemy1 through enemy30 all live inside it?",
        "a list is one variable holding many values in order. 'enemies' replaces my thirty variables. i named something 'enemy27' with my own hands. never again.",
      ],
      questions: [
        "how would YOU keep track of all your enemies without making thirty separate variables?",
        "can one variable hold more than one value?",
        "what's the point of putting all the enemies into one 'enemies' list?",
      ],
      scaffold: "tiny one: a list holds one value, or many values under one name?",
      spar: "i've got enemy1 through enemy30 as separate variables. explain what a single 'enemies' list gives me that thirty variables never could.",
      chapter: { title: "Enemy Twenty-Seven", tease: "gloam has thirty variables named enemy1 through enemy30. it is proud. it should not be." },
      giveaways: ["a list", "array", "holds many", "one variable many values", "collection", "all in one"],
      evidence: ["list", "array", "many", "values", "collection", "group", "one variable", "hold", "store", "together"],
      recap:
        "A list (or array) is one variable that holds many values in order — instead of enemy1, enemy2, enemy3, you have one list called 'enemies' with all of them inside it.",
      notebook: {
        right: ["a list is one variable holding many values in order.", "'enemies' can hold all the enemies, not one each."],
        wrong: "each value needs its own variable; a variable can't hold more than one thing.",
      },
      whatIf: {
        scenario: "what if your game has a bunch of coins scattered around?",
        truth: "Keep them in one 'coins' list instead of coin1, coin2, coin3 — all the coins live together under one name.",
        misconception: "Make a separate variable for every coin on the screen.",
      },
    },
    {
      id: "index",
      name: "Reach an item by its position",
      truth:
        "Each item in a list has a position (an index). You get one with 'item at 2' or 'first'/'last'. The index is how you point at one specific value inside the list.",
      misconception: "Once things are in a list you can't get to any single one of them anymore.",
      misconceptions: [
        { id: "cant-reach-in", label: "can't reach inside", belief: "putting things in a list means you can't pull out one specific item" },
        { id: "no-order", label: "a list has no order", belief: "items in a list are a jumble with no positions" },
      ],
      beliefs: [
        "ok but now they're all mushed into one list. how do i ever grab just the third enemy again?",
        "there's an 'item at' block? i give it a position and it hands me that one?",
        "so 'item at 2' gives me the enemy in position 2, and 'first'/'last' grab the ends?",
        "each item has an index — a position — and 'item at 2' or 'first'/'last' pulls out exactly that one. the list is ordered, not a jumble. i can reach any enemy by its spot.",
      ],
      questions: [
        "once your enemies are in a list, how would you grab just one of them — say the first?",
        "does a list keep its items in an order, or jumble them?",
        "what does the block 'item at 3' give you back?",
      ],
      scaffold: "small one: to grab one item from a list, you give it the item's what — its position, or its colour?",
      spar: "i want the second enemy out of my list but i only know how to use the whole list. explain how an index gets me exactly that one.",
      chapter: { title: "The Third One", tease: "gloam poured all its enemies into a list and now can't find any single one. the index exists for exactly this." },
      giveaways: ["index", "item at", "position", "first", "last", "by its spot", "point at one"],
      evidence: ["index", "item", "position", "first", "last", "at", "spot", "order", "reach", "get", "number"],
      recap:
        "Each item in a list has a position (an index). You get one with 'item at 2' or 'first'/'last'. The index is how you point at one specific value inside the list.",
      notebook: {
        right: ["each list item has a position — an index.", "'item at 2' or 'first'/'last' pulls out one specific value."],
        wrong: "once things are in a list you can't get at any single one.",
      },
      whatIf: {
        scenario: "what if you want the very first enemy in your list to flash?",
        truth: "Grab it with 'first' (or 'item at 1') and flash that one — the index lets you point at exactly it.",
        misconception: "You can only affect the whole list at once, never a single enemy.",
      },
    },
    {
      id: "grow",
      name: "Add and remove items",
      truth:
        "A list can grow and shrink while the game runs: 'add to list' puts a new item in, 'remove from list' takes one out. You don't know ahead of time how many there'll be, and that's fine.",
      misconception: "A list's size is fixed when you make it; you can't add or remove items later.",
      misconceptions: [
        { id: "fixed-size", label: "a list is a fixed size", belief: "you decide the number of items up front and it can never change" },
        { id: "remake-to-change", label: "remake it to change it", belief: "to add an item you have to rebuild the whole list" },
      ],
      beliefs: [
        "so i have to know i'll have exactly thirty enemies and set that up... forever? no new ones, no deaths?",
        "there's an 'add to list' block? i can toss a new enemy in while the game's running?",
        "so when an enemy spawns i 'add' it, and when it dies i 'remove' it from the list?",
        "a list grows and shrinks live — 'add' a new enemy, 'remove' a dead one. i don't need to know the count ahead of time. spawning and dying just work now.",
      ],
      questions: [
        "when a new enemy spawns mid-game, how does it get into your enemies list?",
        "can a list get bigger or smaller while the game is running?",
        "when an enemy is defeated, what do you do to the list?",
      ],
      scaffold: "quick one: can a list grow and shrink while the game runs, or is its size locked when you make it?",
      spar: "enemies keep spawning and dying in my game but my list never changes size. explain which blocks i'm missing and why.",
      chapter: { title: "More, And Fewer", tease: "gloam built a list for exactly thirty enemies. then one spawned. gloam did not have a plan for thirty-one." },
      giveaways: ["add to list", "remove from list", "grows", "shrinks", "insert", "take one out", "changes size"],
      evidence: ["add", "remove", "grow", "shrink", "insert", "delete", "push", "size", "length", "bigger", "smaller"],
      recap:
        "A list can grow and shrink while the game runs: 'add to list' puts a new item in, 'remove from list' takes one out. You don't know ahead of time how many there'll be, and that's fine.",
      notebook: {
        right: ["'add to list' puts a new item in; 'remove from list' takes one out.", "a list can grow and shrink while the game runs."],
        wrong: "a list's size is fixed when you make it and can't change.",
      },
      whatIf: {
        scenario: "what if the player can pick up as many coins as they find?",
        truth: "Start with an empty 'collected' list and 'add to list' each coin as it's grabbed — the list grows however many they get.",
        misconception: "Decide the exact number of coins they'll collect up front, since a list can't grow.",
      },
    },
  ],
  sequence: {
    conceptId: "collection",
    cards: ["you have thirty separate enemy variables", "you make one list called 'enemies'", "you add each enemy to the list", "you reach any one with its index", "you add and remove as they spawn and die"],
    why: "A list holds many values under one name, an index reaches any single one, and add/remove let it grow and shrink — so one 'enemies' list replaces thirty variables and handles spawning live.",
  },
  storyBeats: [
    "the valley is dark. thirty little variables, each named by hand.",
    "a little light. thirty enemies just moved into one list.",
    "the hills are catching the light. items reached by their index.",
    "the whole valley is waking up, lists growing and shrinking as it plays.",
    "every candle is lit. one list holds the whole swarm now.",
  ],
  finale:
    "ok. i get lists. many values under one name, reach any by its index, add and remove on the fly. my thirty variables are one tidy list. i will not miss typing 'enemy27'. you're a good teacher.",
};
