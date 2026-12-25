import assert from "node:assert/strict";
import {
  chunkCoverage,
  normaliseSpeech,
  dueReviewCards,
  recordReview,
  recordSession,
  weekStart,
  repairTarget,
  repairStreak,
  dailyStreak,
} from "../src/lib/daily-learning.ts";
import {
  emptyLearning,
  localDay,
  validateLearning,
  type Card,
  type Learning,
} from "../src/lib/learning.ts";

let failed = 0;
function check(name: string, test: () => void) {
  try {
    test();
    console.log("PASS " + name);
  } catch (error) {
    failed++;
    console.error("FAIL " + name + "\n" + (error as Error).message);
  }
}
const at = (day: string, hour = 12) =>
  new Date(day + `T${String(hour).padStart(2, "0")}:00:00`).getTime();
const now = at("2026-09-25");
const card = (i: number, due = now - 1000): Card => ({
  id: `recall:${i}`,
  course: "teamwork",
  prompt: "fixture-Q",
  answer: "fixture-A",
  stage: 0,
  due,
});
const withCards = (n: number): Learning => ({
  ...emptyLearning(),
  cards: Object.fromEntries(
    Array.from({ length: n }, (_, i) => {
      const c = card(i);
      return [c.id, c];
    }),
  ),
});
const streakBase = (): Learning => ({
  ...withCards(3),
  sessionDays: {
    "2026-09-21": ["m:s1"],
    "2026-09-22": ["m:s2"],
    "2026-09-24": ["n:s1"],
    "2026-09-25": ["n:s2"],
  },
});
check("Token matching and boundaries", () => {
  assert.equal(chunkCoverage("RED moon!", [{phrase:"red moon"}]).percent,100);
  assert.equal(chunkCoverage("red moonlight", [{phrase:"moon"}]).percent,0);
});
check(
  "reviews are due-only, deterministic, capped and leave the source untouched",
  () => {
    const d = withCards(8);
    d.cards["recall:8"] = card(8, now + 1000);
    const before = JSON.stringify(d);
    assert.equal(dueReviewCards(d, 5, now).length, 5);
    assert.equal(dueReviewCards(d, 20, now).length, 8);
    assert.equal(JSON.stringify(d), before);
  },
);
check(
  "review history, local date and XP update once while the card is not due again",
  () => {
    const d = withCards(1),
      next = recordReview(d, "recall:0", false, now);
    assert.notEqual(next, d);
    assert.equal(next.days["2026-09-25"], 5);
    assert.deepEqual(next.reviewHistory?.["2026-09-25"], ["recall:0"]);
    assert.ok(next.cards["recall:0"].due > now);
    assert.equal(recordReview(next, "recall:0", false, now), next);
    assert.equal(recordReview(d, "missing", false, now), d);
    assert.deepEqual(validateLearning(JSON.parse(JSON.stringify(next))), next);
  },
);
check(
  "daily sessions are idempotent within the day and do not rewrite older progress",
  () => {
    const d = emptyLearning();
    const one = recordSession(d, "fixture-01", 1, now);
    assert.equal(one.days["2026-09-25"], 10);
    assert.deepEqual(one.sessionDays?.["2026-09-25"], ["fixture-01:s1"]);
    assert.equal(recordSession(one, "fixture-01", 1, now), one);
    const two = recordSession(one, "fixture-01", 2, now);
    assert.equal(two.days["2026-09-25"], 20);
    assert.equal(Object.keys(d.days).length, 0);
    assert.deepEqual(validateLearning(JSON.parse(JSON.stringify(two))), two);
  },
);
check(
  "week starts Monday and repair finds a real missed date after learning began",
  () => {
    assert.equal(weekStart("2026-09-27"), "2026-09-21");
    assert.equal(weekStart("2026-09-28"), "2026-09-28");
    assert.equal(repairTarget(streakBase(), "2026-09-25"), "2026-09-23");
    assert.equal(repairTarget(emptyLearning(), "2026-09-25"), undefined);
    assert.equal(
      repairTarget(
        { ...emptyLearning(), sessionDays: { "2026-09-25": ["m:s1"] } },
        "2026-09-25",
      ),
      undefined,
    );
  },
);
check(
  "repair needs completed nonempty recall evidence and can be used only once per week",
  () => {
    let d = streakBase();
    assert.equal(repairStreak(d, "2026-09-23", [], now), d);
    assert.equal(repairStreak(d, "2026-09-23", ["recall:0"], now), d);
    for (const id of Object.keys(d.cards)) d = recordReview(d, id, false, now);
    const next = repairStreak(
      d,
      "2026-09-23",
      ["recall:0", "recall:1", "recall:2"],
      now,
    );
    assert.notEqual(next, d);
    assert.equal(next.repairs?.["2026-09-21"]?.day, "2026-09-23");
    assert.equal(repairTarget(next, "2026-09-25"), undefined);
    assert.equal(repairStreak(next, "2026-09-23", ["recall:0"], now), next);
    assert.deepEqual(validateLearning(JSON.parse(JSON.stringify(next))), next);
  },
);
check(
  "a partial recall set cannot repair a day when more cards remain due",
  () => {
    let d = {
      ...streakBase(),
      ...withCards(20),
      sessionDays: streakBase().sessionDays,
    };
    d = recordReview(d, "recall:0", false, now);
    assert.equal(repairStreak(d, "2026-09-23", ["recall:0"], now), d);
  },
);
check(
  "daily streak uses completed sessions and earned repairs, not unrelated XP",
  () => {
    let d = streakBase();
    assert.equal(dailyStreak(d, new Date(now)), 2);
    for (const id of Object.keys(d.cards)) d = recordReview(d, id, false, now);
    const next = repairStreak(d, "2026-09-23", Object.keys(d.cards), now);
    assert.equal(dailyStreak(next, new Date(now)), 5);
    assert.equal(
      dailyStreak(
        { ...emptyLearning(), days: { [localDay(new Date(now))]: 100 } },
        new Date(now),
      ),
      0,
    );
    assert.equal(
      dailyStreak(
        { ...emptyLearning(), sessionDays: { "2026-09-24": ["a:s1"] } },
        new Date(now),
      ),
      1,
    );
  },
);
if (failed) {
  console.error(`${failed} daily-learning groups failed.`);
  process.exitCode = 1;
} else console.log("Daily-learning: all groups passed.");

