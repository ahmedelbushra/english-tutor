# Young-learner unit pack format (Grade 1, We Can! 1)

For children who can't read yet: everything is picture + audio, with short English instructions and Arabic help.
Files: `content/g1/u0.json` (Introduction) … `u5.json`. Check with `node tools/validate.mjs` (validates every course).

**Copyright rule:** use the book's syllabus (words, phrases, letters, topics). Chants must be ORIGINAL or
traditional public-domain rhymes (e.g. "Head, Shoulders, Knees and Toes", "Five Little Monkeys", the alphabet
song). Never copy the book's own chant lyrics or dialogues word for word except tiny functional phrases that
ARE the syllabus ("What's your name?", "My name's ...", "How old are you?", "I'm six years old.").

```jsonc
{
  "id": "u1", "unit": 1,                       // 0 = Introduction
  "title": "My Friends", "titleAr": "أصدقائي",
  "emoji": "👋", "color": "#e8590c",            // accent colour, readable on white
  "summary": "One sentence for the tutor.",
  "goals": ["I can say hello and my name.", "..."],          // 3-6 "I can" goals in simple English
  "goalsAr": ["أستطيع أن أقول مرحبا واسمي.", "..."],          // same goals in Arabic (same order)

  "words": [                                    // picture words (>= 6). Every word needs a clear emoji.
    { "word": "red", "emoji": "🔴", "cat": "Colors", "ar": "أحمر" },
    { "word": "three", "emoji": "3️⃣", "cat": "Numbers", "ar": "ثلاثة", "count": 3 },  // numbers: add "count"
    { "word": "Stand up.", "emoji": "🧍", "cat": "Actions", "ar": "قف" }               // commands are words too
  ],                                            // each "cat" needs >= 3 words; emoji must be distinct within a cat

  "phrases": [                                  // Talk Time: a question/line and its answer (>= 3)
    { "q": "What's your name?", "a": "My name's Sara.", "emoji": "🙋", "ar": "ما اسمك؟ اسمي سارة." }
  ],                                            // "a" may be "" for single lines (e.g. "Welcome!")

  "letterMode": "upper",                        // which letter form this unit practises: upper | lower | both
  "letters": [                                  // the unit's letters (>= 3; U1/U2 can have all 26)
    { "upper": "A", "lower": "a", "word": "apple", "emoji": "🍎", "ar": "تفاحة" }
  ],

  "chant": { "title": "Hello Song", "lines": ["Hello, hello, how are you?", "..."] },  // 4-10 short lines
  "teacherTips": ["Do the actions together: stand up, sit down.", "..."]             // 2-5 tips for the tutor
}
```

Rules:
- English must be simple (1-6 words per word/line, short phrases). Use American English like the book.
- Arabic (`ar`, `titleAr`, `goalsAr`) must be correct Modern Standard Arabic a parent understands.
- Emoji: pick ones that clearly show the thing (🍎 apple, 🐻 bear, 🐄 cow, 🦆 duck, 🥚 egg, 🐟 fish, 🐐 goat,
  🎩 hat, 🖋️ ink, ✈️ jet). Colours: 🔴🟠🟡🟢🔵🟣🩷⚪⚫🟤. Shapes: 🟥 square, 🔺 triangle, ▭ is not an emoji, so use
  📏 or 🟫 carefully: prefer 🟦 square / 🔷 diamond / ⭐ star / ⚪ circle / 🔺 triangle / 🟩 rectangle-like (note in ar).
- Saudi-friendly names and context (Labeeb, Labeeba, Sara, Fahad, Noura, Omar), modest and family-friendly.
- No listening/speaking task references to the book's CD tracks.
