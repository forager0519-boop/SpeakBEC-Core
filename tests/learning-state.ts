import assert from "node:assert/strict";
import {
  emptyLearning,
  validateLearning,
  reviewCard,
  intervals,
  streak,
  localDay,
} from "../src/lib/learning.ts";
const d = emptyLearning();
assert.deepEqual(validateLearning(JSON.parse(JSON.stringify(d))), d);
assert.throws(() =>
  validateLearning({ version: 2, attempts: {}, cards: {}, days: {} }),
);
assert.throws(() =>
  validateLearning(
    JSON.parse(
      '{"version":3,"attempts":{"__proto__":{}},"cards":{},"days":{}}',
    ),
  ),
);
const now = Date.now();
const c = {
  id: "topic:lesson:recall",
  course: "topic",
  prompt: "fixture-Q",
  answer: "fixture-A",
  stage: 0,
  due: now,
};
assert.equal(reviewCard(c, false, now).due, now + 86400000);
assert.equal(reviewCard({ ...c, stage: 5 }, true, now).due, now + 6 * 3600000);
assert.equal(reviewCard({ ...c, stage: 6 }, false, now).stage, 6);
for (let i = 0; i < 7; i++) assert.ok(intervals[i] > 0);
d.days[localDay()] = 20;
const yesterday = new Date();
yesterday.setDate(yesterday.getDate() - 1);
d.days[localDay(yesterday)] = 20;
assert.equal(streak(d), 2);
assert.throws(() =>
  validateLearning({ ...d, cards: { bad: { ...c, stage: 9 } } }),
);
console.log(
  "Learning state: version validation, prototype rejection, review intervals, stage cap and local-day streak passed.",
);
// Deep lesson drafts must remain compatible with v3 progress export/import.
const deep = {
  kind: 'deep' as const, course: 'teamwork', lesson: 'fixture-01', title: 'Teamwork',
  draft: 'test-A', checks: [false, false, false], seconds: 0, mode: 'free' as const,
  practice: { step: 3, stance: 1, reflection: 'No owner.', outline: ['Roles'], guided: ['Because'], repetitions: [2, 0], followUps: ['test-B'], freeSeconds: 21, challengeSeconds: 60 },
};
const withDeep = { ...emptyLearning(), attempts: { 'deep:fixture-01': deep } };
assert.deepEqual(validateLearning(JSON.parse(JSON.stringify(withDeep))), withDeep);
for (const bad of [{...deep.practice,step:9},{...deep.practice,stance:4},{...deep.practice,repetitions:[-1]},{...deep.practice,guided:[25]},{...deep.practice,freeSeconds:Infinity}]) {
 assert.throws(()=>validateLearning({...withDeep,attempts:{'deep:fixture-01':{...deep,practice:bad}}}));
}
console.log('Deep progress: v3 round-trip and malformed draft rejection passed.');

