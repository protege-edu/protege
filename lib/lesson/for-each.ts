import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Green belt, block coding.
 * A kid who just learned the FOR-EACH loop (do the same thing to every item in a list) teaches Gloam. Gloam has a
 * tidy list now but still writes out an action for each item one by one. Senior age style (dry, lowercase).
 */
export const forEach: LessonBlueprint = {
  id: "for-each",
  ageStyle: "senior",
  grade: 8,
  topic: "for-each loops",
  topicWords: ["for each", "every", "list", "item", "loop", "all", "through", "repeat", "each one", "go through", "enemy", "block", "run", "same", "one by one"],
  title: "Do something to every item",
  subject: "Coding — looping over a list",
  opener:
    "ok so i put my enemies in a list, like you said, i'm very proud. but to move all of them i wrote 'move item at 1', 'move item at 2', 'move item at 3'... down to 'move item at 30'. the list didn't really save me any typing. ...wait, it was supposed to, wasn't it.",
  concepts: [
    {
      id: "foreach",
      name: "A for-each loop visits every item",
      truth:
        "A 'for each item in list' loop runs the same code once for every item, handing you each one in turn. You write the action ONCE and it happens to every item automatically.",
      misconception: "To do something to each item you still have to write the action out once per item.",
      misconceptions: [
        { id: "write-per-item", label: "write it per item", belief: "you still write the move once for each enemy in the list" },
        { id: "list-is-pointless", label: "the list didn't help", belief: "putting things in a list doesn't actually save any work" },
      ],
      beliefs: [
        "the enemies are in a list, sure, but to move them i still write 'move' thirty times. the list is just... storage.",
        "there's a 'for each' loop? that runs my move on every enemy by itself?",
        "so i write 'move' once inside the for-each, and it does it to every item in the list?",
        "a for-each loop runs my code once per item, handing me each enemy in turn. i write 'move' ONCE and all thirty move. the list finally earns its keep.",
      ],
      questions: [
        "how would you move all thirty enemies by writing the move block just once?",
        "is there a loop that goes through every item in a list for you?",
        "inside a 'for each' loop, how many times do you write the action?",
      ],
      scaffold: "tiny one: in a for-each loop, you write the action once, or once per item?",
      spar: "i wrote 'move item at 1' through 'move item at 30' by hand. explain how a for-each loop does all thirty from one line.",
      chapter: { title: "Still Thirty Times", tease: "gloam made the list. then wrote the move out thirty times anyway. we are so close." },
      giveaways: ["for each", "loops through", "every item", "once per item", "visits each", "goes through the list"],
      evidence: ["for each", "every", "each", "loop", "through", "all", "item", "list", "once", "goes through"],
      recap:
        "A 'for each item in list' loop runs the same code once for every item, handing you each one in turn. You write the action once and it happens to every item automatically.",
      notebook: {
        right: ["a for-each loop runs your code once for every item.", "you write the action once and it applies to all of them."],
        wrong: "you still have to write the action once per item in the list.",
      },
      whatIf: {
        scenario: "what if every coin in your coins list should spin?",
        truth: "Put 'spin' inside a 'for each coin in coins' loop — it spins every coin from that one block, no matter how many there are.",
        misconception: "Write a spin block for each coin separately.",
      },
    },
    {
      id: "current",
      name: "The loop gives you the current item",
      truth:
        "Each time around, the loop hands you THE current item (often called 'item' or 'the enemy'), so your code can act on that exact one — move it, check it, change it — before moving to the next.",
      misconception: "A for-each loop just runs your code N times; it doesn't tell you which item you're on.",
      misconceptions: [
        { id: "no-current", label: "no handle on the item", belief: "the loop runs repeatedly but you can't tell which item is current" },
        { id: "all-at-once", label: "acts on all at once", belief: "the loop changes every item at the same time, not one at a time" },
      ],
      beliefs: [
        "so the loop runs thirty times, but... which enemy am i even moving each time? all of them?",
        "the loop hands me the current enemy each time around?",
        "so each pass i get THIS enemy, and i move or check that exact one before the next?",
        "the loop gives me the current item each time — i act on that one enemy, then the next. i can finally check 'is THIS enemy off screen?' per enemy, not guess.",
      ],
      questions: [
        "inside the loop, how do you know which enemy you're working on right now?",
        "does the loop act on all items at once, or hand you one at a time?",
        "how would you check if the current enemy, specifically, has gone off screen?",
      ],
      scaffold: "small one: each time a for-each loop runs, does it hand you one item, or all of them?",
      spar: "i want to flash only the enemies that are hurt. explain how the loop's current item lets me check each one on its own.",
      chapter: { title: "This One, Then The Next", tease: "gloam's loop runs thirty times but it has no idea which enemy it's on. the loop was handing it the answer the whole time." },
      giveaways: ["current item", "this item", "the loop hands you", "each one in turn", "gives you the item", "one at a time"],
      evidence: ["current", "item", "this", "each one", "in turn", "one at a time", "the enemy", "variable", "hands you", "turn"],
      recap:
        "Each time around, the loop hands you the current item, so your code can act on that exact one — move it, check it, change it — before moving to the next.",
      notebook: {
        right: ["each pass, the loop hands you the current item.", "your code acts on that one, then moves to the next."],
        wrong: "the loop just runs N times without telling you which item you're on.",
      },
      whatIf: {
        scenario: "what if only the enemies touching the player should lose health?",
        truth: "In the for-each, check whether the current enemy touches the player, and only then lower that one's health.",
        misconception: "You can only lower every enemy's health at once, since the loop doesn't give you one.",
      },
    },
    {
      id: "safe-size",
      name: "It works no matter how many there are",
      truth:
        "A for-each loop doesn't care if the list has 3 items or 300 — it visits however many are in it right now. So as enemies spawn and die, the same loop still handles exactly the ones that exist.",
      misconception: "The loop is tied to a fixed count, so it breaks when the list grows or shrinks.",
      misconceptions: [
        { id: "fixed-count", label: "the loop has a fixed count", belief: "the loop is locked to a number and breaks when the list changes size" },
        { id: "must-update-count", label: "update the count by hand", belief: "you have to change the loop's number every time the list grows" },
      ],
      beliefs: [
        "so if an enemy dies and the list shrinks, my loop's still set to thirty and... crashes? i update the number by hand?",
        "the for-each just uses however many are in the list right now?",
        "so whether there are 3 enemies or 300, the same loop handles exactly what's there?",
        "a for-each adapts to the list's live size — 3 or 300, it visits exactly the ones that exist. spawning and dying never break it. i was going to hand-edit a count forever.",
      ],
      questions: [
        "if an enemy dies and the list shrinks, does your for-each loop need changing?",
        "does the loop use a fixed number, or however many items are in the list right now?",
        "why is a for-each safer than a 'repeat 30' when enemies keep spawning?",
      ],
      scaffold: "quick one: does a for-each loop use a fixed number, or however many items the list has right now?",
      spar: "my 'repeat 30' loop crashes when the 31st enemy spawns. explain why a for-each loop wouldn't.",
      chapter: { title: "Three Or Three Hundred", tease: "gloam hard-coded 'repeat 30'. then the thirty-first enemy spawned. the for-each loop would simply not have cared." },
      giveaways: ["however many", "whatever's in the list", "any size", "adapts", "3 or 300", "list's size", "doesn't need a number"],
      evidence: ["however many", "size", "length", "any", "adapts", "grow", "shrink", "whatever", "no matter", "all of them", "live"],
      recap:
        "A for-each loop doesn't care if the list has 3 items or 300 — it visits however many are in it right now. As items are added and removed, the same loop still handles exactly the ones that exist.",
      notebook: {
        right: ["a for-each visits however many items the list has right now.", "it keeps working as the list grows and shrinks."],
        wrong: "the loop is tied to a fixed count and breaks when the list changes size.",
      },
      whatIf: {
        scenario: "what if waves of enemies spawn so you never know the exact number on screen?",
        truth: "A 'for each enemy in enemies' loop handles whatever's in the list this moment — you never set a number, so any wave size just works.",
        misconception: "Guess the biggest possible number and 'repeat' that many times.",
      },
    },
  ],
  sequence: {
    conceptId: "foreach",
    cards: ["you have an 'enemies' list", "you write 'for each enemy in enemies'", "inside it, you write 'move' just once", "the loop hands you each enemy in turn", "every enemy moves, however many there are"],
    why: "A for-each loop runs your code once per item, hands you the current one each pass, and uses the list's live size — so one block moves every enemy, and it never breaks when the list changes.",
  },
  storyBeats: [
    "the valley is dark. a tidy list, but the work still done by hand.",
    "a little light. one loop just touched every item at once.",
    "the hills are catching the light. for-each loops running everywhere.",
    "the whole valley is waking up, whole lists handled in one line.",
    "every candle is lit. three or three hundred, the loop just works.",
  ],
  finale:
    "ok. i get for-each loops. write the action once, the loop hands me each item, and it works for any list size. my thirty move-blocks are one loop now. the list finally pulled its weight. you're a good teacher.",
};
