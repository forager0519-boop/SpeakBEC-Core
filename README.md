# SpeakBEC Core

A standalone TypeScript library extracted from SpeakBEC for building browser-based practice tools. Bring your own prompts and transcripts. No service keys or runtime dependencies are required.

## Why I built this

As a Business English tutor, I keep coming back to one question. What can a learner do between lessons, when there’s no one around to practise with? I built SpeakBEC so someone could record an answer, listen back and try again in private. I want that opportunity to be open to anyone. By sharing the learning code, I hope other teachers and developers can build practice tools for learners I’ll never meet.

## Getting started

Run `npm test` with Node.js 22.18 or later. Try this in a TypeScript module at the project root:

```ts
import { chunkCoverage } from "./src/lib/daily-learning.ts";
console.log(chunkCoverage("Red moon!", [{ phrase: "red moon" }]).percent); // 100
```

- learning.ts validates v3 progress records and schedules reviews. Browser storage helpers use localStorage and IndexedDB. Test in an isolated origin to avoid sharing existing SpeakBEC records.
- daily-learning.ts tracks practice sessions, streaks and phrase matches. Phrase coverage does not measure pronunciation.
- word-count.ts counts English words.

This package contains the learning core only. The web application, courses, recordings and internal documentation are excluded. The MIT license covers the supplied software. All rights to original SpeakBEC course content are reserved.

