import type { Learning, Card } from "./learning.ts";
import { localDay, reviewCard } from "./learning.ts";

const irregular: Record<string, string> = {
  kept: "keep",
  keeping: "keep",
  streamlined: "streamline",
  streamlining: "streamline",
  renegotiated: "renegotiate",
  renegotiating: "renegotiate",
  prioritised: "prioritise",
  prioritising: "prioritise",
  held: "hold",
  holding: "hold",
  built: "build",
  building: "build",
  got: "get",
  getting: "get",
  gets: "get",
  made: "make",
  making: "make",
  ran: "run",
  running: "run",
  said: "say",
  saying: "say",
  went: "go",
  going: "go",
  taken: "take",
  taking: "take",
  took: "take",
  cutting: "cut",
  cut: "cut",
  costs: "cost",
  costing: "cost",
  people: "people",
  has: "have",
  had: "have",
  is: "be",
  am: "be",
  are: "be",
  was: "be",
  were: "be",
  does: "do",
  did: "do",
  done: "do",
};
function token(word: string) {
  if (word === "one's" || word === "someone's" || word.endsWith("'s"))
    return word;
  if (irregular[word]) return irregular[word];
  if (word.length > 5 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 5 && word.endsWith("ing"))
    return word.slice(0, -3).replace(/(.)\1$/, "$1");
  if (word.length > 4 && word.endsWith("ed")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss"))
    return word.slice(0, -1);
  return word;
}
export function normaliseSpeech(value: string) {
  return value
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\b(let's)\b/g, "let us")
    .replace(/\b(can't)\b/g, "cannot")
    .replace(/[^a-z0-9' ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map(token)
    .join(" ");
}
export function chunkCoverage(
  transcript: string,
  chunks: { phrase: string; variants?: string[] }[],
) {
  const words = " " + normaliseSpeech(transcript) + " ";
  const hits = chunks.map((c) =>
    [c.phrase, ...(c.variants || [])].some((phrase) => {
      // Ellipses are open slots; possessive placeholders match one bounded person/reference.
      const parts = phrase
        .split(/…|\.{3}/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!parts.length) return false;
      let after = 0;
      for (const part of parts) {
        const s = normaliseSpeech(part).replace(
          /\b(?:someone's|one's)\b/g,
          "__person__",
        );
        const regex = new RegExp(
          "(?:^| )" +
            s
              .split("__person__")
              .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
              .join("(?:my|your|his|her|our|their|each member's|the team's)") +
            "(?= |$)",
          "g",
        );
        regex.lastIndex = after;
        const found = regex.exec(words);
        if (!found) return false;
        after = regex.lastIndex;
      }
      return true;
    }),
  );
  const matched = chunks.filter((_, i) => hits[i]).map((c) => c.phrase);
  const missed = chunks.filter((_, i) => !hits[i]).map((c) => c.phrase);
  return {
    matched,
    missed,
    total: chunks.length,
    percent: chunks.length
      ? Math.round((matched.length / chunks.length) * 100)
      : 0,
  };
}
export function dueReviewCards(
  d: Learning,
  limit = 5,
  now = Date.now(),
): Card[] {
  return Object.values(d.cards)
    .filter((c) => c.due <= now)
    .sort((a, b) => a.due - b.due || a.id.localeCompare(b.id))
    .slice(0, limit);
}
export function recordReview(
  d: Learning,
  id: string,
  again: boolean,
  now = Date.now(),
): Learning {
  const card = d.cards[id];
  if (!card || card.due > now) return d;
  const date = localDay(new Date(now));
  return {
    ...d,
    cards: { ...d.cards, [id]: reviewCard(card, again, now) },
    reviewHistory: {
      ...d.reviewHistory,
      [date]: [...new Set([...(d.reviewHistory?.[date] || []), id])],
    },
    days: { ...d.days, [date]: (d.days[date] || 0) + 5 },
  };
}
export function recordSession(
  d: Learning,
  lesson: string,
  session: number,
  now = Date.now(),
): Learning {
  const date = localDay(new Date(now));
  const id = `${lesson}:s${session}`;
  if (d.sessionDays?.[date]?.includes(id)) return d;
  return {
    ...d,
    sessionDays: {
      ...d.sessionDays,
      [date]: [...(d.sessionDays?.[date] || []), id],
    },
    days: { ...d.days, [date]: (d.days[date] || 0) + 10 },
  };
}
export function weekStart(day = localDay()) {
  const date = new Date(day + "T12:00:00");
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return localDay(date);
}
export function repairTarget(
  d: Learning,
  today = localDay(),
): string | undefined {
  const week = weekStart(today);
  if (d.repairs?.[week]) return;
  const first = Object.keys(d.sessionDays || {})
    .filter((k) => d.sessionDays?.[k]?.length)
    .sort()[0];
  if (!first) return;
  const date = new Date(today + "T12:00:00");
  for (let i = 1; i <= 6; i++) {
    date.setDate(date.getDate() - 1);
    const day = localDay(date);
    if (day < week || day < first) return;
    if (!d.sessionDays?.[day]?.length) return day;
  }
}
export function repairStreak(
  d: Learning,
  target: string,
  requiredIds: string[],
  now = Date.now(),
  startedAt = new Date(localDay(new Date(now)) + "T00:00:00").getTime(),
): Learning {
  const today = localDay(new Date(now));
  const available = new Set([
    ...Object.values(d.cards)
      .filter((c) => c.due <= now)
      .map((c) => c.id),
    ...(d.reviewHistory?.[today] || []).filter(
      (id) => (d.cards[id]?.lastReviewed || 0) >= startedAt,
    ),
  ]);
  if (requiredIds.length < Math.min(20, available.size)) return d;
  if (
    target !== repairTarget(d, today) ||
    !requiredIds.length ||
    requiredIds.length > 20 ||
    new Set(requiredIds).size !== requiredIds.length ||
    !requiredIds.every(
      (id) =>
        d.reviewHistory?.[today]?.includes(id) &&
        (d.cards[id]?.lastReviewed || 0) >= startedAt,
    )
  )
    return d;
  return {
    ...d,
    repairs: {
      ...d.repairs,
      [weekStart(today)]: { usedOn: today, day: target, cardIds: requiredIds },
    },
  };
}
export function dailyStreak(d: Learning, now = new Date()) {
  const active = new Set(
    Object.entries(d.sessionDays || {})
      .filter(([, ids]) => ids.length)
      .map(([day]) => day),
  );
  Object.values(d.repairs || {}).forEach((r) => active.add(r.day));
  const date = new Date(now);
  if (!active.has(localDay(date))) date.setDate(date.getDate() - 1);
  let n = 0;
  while (active.has(localDay(date))) {
    n++;
    date.setDate(date.getDate() - 1);
  }
  return n;
}

