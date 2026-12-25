export type DeepPractice = {
  step: number;
  stance: number;
  reflection: string;
  outline: string[];
  guided: string[];
  repetitions: number[];
  followUps: string[];
  freeSeconds: number;
  challengeSeconds: number;
  sessionCompletedAt?: string[];
  drillDone?: boolean[];
  drillSeconds?: number[];
  drillErrors?: number[];
  challengeTranscript?: string;
  transcriptConfirmed?: boolean;
  skipChecks?: boolean[];
  questionSeconds?: number[];
  questionTranscripts?: string[];
};
export type Attempt = {
  kind?: "deep";
  practice?: DeepPractice;
  course: string;
  lesson: string;
  title: string;
  draft: string;
  guidedDraft?: string;
  recallDraft?: string;
  checks: boolean[];
  completedAt?: string;
  updatedAt?: string;
  seconds: number;
  mode: "free" | "challenge";
};
export type Card = {
  id: string;
  course: string;
  prompt: string;
  answer: string;
  stage: number;
  due: number;
  lastReviewed?: number;
};
export type Learning = {
  version: 3;
  attempts: Record<string, Attempt>;
  cards: Record<string, Card>;
  days: Record<string, number>;
  sessionDays?: Record<string, string[]>;
  reviewHistory?: Record<string, string[]>;
  repairs?: Record<string, { usedOn: string; day: string; cardIds: string[] }>;
  feedbackHistory?: {
    lesson: string;
    at: string;
    percent: number;
    missed: string[];
  }[];
};
export const STORAGE_KEY = "speakbec:learning:v3";
export const intervals = [6 / 24, 1, 3, 7, 14, 21, 28].map((d) => d * 86400000);
export function emptyLearning(): Learning {
  return { version: 3, attempts: {}, cards: {}, days: {} };
}
export function loadLearning(): Learning {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    return s ? validateLearning(JSON.parse(s)) : emptyLearning();
  } catch {
    return emptyLearning();
  }
}
export function validateLearning(v: unknown): Learning {
  if (!v || typeof v !== "object") throw new Error("Invalid file");
  const d = v as Learning;
  if (d.version !== 3 || !d.attempts || !d.cards || !d.days)
    throw new Error("This is not a SpeakBEC v3 progress file.");
  const safe = emptyLearning();
  const validKey = (k: string) =>
    /^[a-zA-Z0-9:_-]{1,160}$/.test(k) &&
    !["__proto__", "constructor", "prototype"].includes(k);
  for (const [k, a] of Object.entries(d.attempts)) {
    if (
      !validKey(k) ||
      !a ||
      typeof a.course !== "string" ||
      typeof a.lesson !== "string" ||
      typeof a.title !== "string" ||
      typeof a.draft !== "string" ||
      a.draft.length > 20000 ||
      !Array.isArray(a.checks) ||
      !a.checks.every((c) => typeof c === "boolean") ||
      !Number.isFinite(a.seconds) ||
      a.seconds < 0 ||
      !["free", "challenge"].includes(a.mode) ||
      (a.completedAt && !Number.isFinite(Date.parse(a.completedAt))) ||
      (a.updatedAt && !Number.isFinite(Date.parse(a.updatedAt)))
    )
      throw new Error("Invalid attempt");
    if (
      (a.guidedDraft !== undefined &&
        (typeof a.guidedDraft !== "string" || a.guidedDraft.length > 20000)) ||
      (a.recallDraft !== undefined &&
        (typeof a.recallDraft !== "string" || a.recallDraft.length > 20000))
    )
      throw new Error("Invalid draft");
    safe.attempts[k] = { ...a };
    if (a.kind !== undefined && a.kind !== "deep")
      throw new Error("Invalid practice kind");
    if (a.practice !== undefined) {
      const p = a.practice;
      if (
        a.kind !== "deep" ||
        !p ||
        !Number.isInteger(p.step) ||
        p.step < 0 ||
        p.step > 6 ||
        !Number.isInteger(p.stance) ||
        p.stance < -1 ||
        p.stance > 2 ||
        typeof p.reflection !== "string" ||
        p.reflection.length > 20000 ||
        ![p.outline, p.guided, p.followUps].every(
          (xs) =>
            Array.isArray(xs) &&
            xs.length <= 10 &&
            xs.every((x) => typeof x === "string" && x.length <= 20000),
        ) ||
        !Array.isArray(p.repetitions) ||
        p.repetitions.length > 12 ||
        !p.repetitions.every((n) => Number.isInteger(n) && n >= 0 && n <= 2) ||
        ![p.freeSeconds, p.challengeSeconds].every(
          (n) => Number.isFinite(n) && n >= 0 && n <= 600,
        )
      )
        throw new Error("Invalid deep practice");
      if (
        p.drillSeconds &&
        (!Array.isArray(p.drillSeconds) ||
          p.drillSeconds.length !== 3 ||
          p.drillSeconds.some((n) => !Number.isFinite(n) || n < 0 || n > 60))
      )
        throw new Error("Invalid drill recording");
      if (
        (p.sessionCompletedAt &&
          (!Array.isArray(p.sessionCompletedAt) ||
            p.sessionCompletedAt.length !== 3 ||
            p.sessionCompletedAt.some(
              (d) =>
                typeof d !== "string" ||
                (d !== "" && !Number.isFinite(Date.parse(d))),
            ))) ||
        (p.drillDone &&
          (!Array.isArray(p.drillDone) ||
            p.drillDone.length !== 3 ||
            p.drillDone.some((v) => typeof v !== "boolean"))) ||
        (p.drillErrors &&
          (!Array.isArray(p.drillErrors) ||
            p.drillErrors.length !== 3 ||
            p.drillErrors.some(
              (v) => !Number.isInteger(v) || v < 0 || v > 10000,
            ))) ||
        (p.challengeTranscript !== undefined &&
          (typeof p.challengeTranscript !== "string" ||
            p.challengeTranscript.length > 20000)) ||
        (p.transcriptConfirmed !== undefined &&
          typeof p.transcriptConfirmed !== "boolean") ||
        (p.skipChecks &&
          (!Array.isArray(p.skipChecks) ||
            p.skipChecks.length !== 3 ||
            p.skipChecks.some((v) => typeof v !== "boolean"))) ||
        (p.questionSeconds &&
          (!Array.isArray(p.questionSeconds) ||
            p.questionSeconds.length > 6 ||
            p.questionSeconds.some(
              (v) => !Number.isFinite(v) || v < 0 || v > 600,
            ))) ||
        (p.questionTranscripts &&
          (!Array.isArray(p.questionTranscripts) ||
            p.questionTranscripts.length > 6 ||
            p.questionTranscripts.some(
              (v) => typeof v !== "string" || v.length > 3000,
            )))
      )
        throw new Error("Invalid daily practice");
    }
  }
  for (const [k, c] of Object.entries(d.cards)) {
    if (
      !validKey(k) ||
      !c ||
      c.id !== k ||
      typeof c.course !== "string" ||
      typeof c.prompt !== "string" ||
      typeof c.answer !== "string" ||
      !Number.isInteger(c.stage) ||
      c.stage < 0 ||
      c.stage > 6 ||
      !Number.isFinite(c.due)
    )
      throw new Error("Invalid review card");
    safe.cards[k] = { ...c };
  }
  for (const [k, n] of Object.entries(d.days)) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(k) ||
      !Number.isFinite(n) ||
      n < 0 ||
      n > 100000
    )
      throw new Error("Invalid daily record");
    safe.days[k] = n;
  }
  for (const field of ["sessionDays", "reviewHistory"] as const) {
    if (d[field] !== undefined) {
      if (!d[field] || typeof d[field] !== "object" || Array.isArray(d[field]))
        throw new Error("Invalid daily history");
      const checked: Record<string, string[]> = {};
      for (const [date, ids] of Object.entries(d[field]!)) {
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          !Array.isArray(ids) ||
          ids.length > 5000 ||
          !ids.every((id) => typeof id === "string" && validKey(id))
        )
          throw new Error("Invalid daily history entry");
        checked[date] = [...new Set(ids)];
      }
      safe[field] = checked;
    }
  }
  if (d.repairs !== undefined) {
    if (!d.repairs || typeof d.repairs !== "object" || Array.isArray(d.repairs))
      throw new Error("Invalid repair history");
    safe.repairs = {};
    for (const [week, r] of Object.entries(d.repairs)) {
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(week) ||
        !r ||
        ![r.usedOn, r.day].every(
          (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s),
        ) ||
        !Array.isArray(r.cardIds) ||
        r.cardIds.length > 20 ||
        !r.cardIds.length ||
        !r.cardIds.every(validKey)
      )
        throw new Error("Invalid repair entry");
      safe.repairs[week] = r;
    }
  }
  if (d.feedbackHistory !== undefined) {
    if (
      !Array.isArray(d.feedbackHistory) ||
      d.feedbackHistory.length > 1000 ||
      d.feedbackHistory.some(
        (f) =>
          !f ||
          !validKey(f.lesson) ||
          !Number.isFinite(Date.parse(f.at)) ||
          !Number.isFinite(f.percent) ||
          f.percent < 0 ||
          f.percent > 100 ||
          !Array.isArray(f.missed) ||
          f.missed.length > 12 ||
          f.missed.some((s) => typeof s !== "string" || s.length > 500),
      )
    )
      throw new Error("Invalid feedback history");
    safe.feedbackHistory = d.feedbackHistory;
  }
  return safe;
}
export function saveLearning(d: Learning) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
  window.dispatchEvent(new Event("speakbec-progress"));
}
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function streak(d: Learning) {
  const day = new Date();
  if (!d.days[localDay(day)]) day.setDate(day.getDate() - 1);
  let n = 0;
  while (d.days[localDay(day)]) {
    n++;
    day.setDate(day.getDate() - 1);
  }
  return n;
}
export function reviewCard(c: Card, again: boolean, now = Date.now()): Card {
  const stage = again ? 0 : Math.min(c.stage + 1, 6);
  return { ...c, stage, due: now + intervals[stage], lastReviewed: now };
}
export function downloadProgress(d: Learning) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `speakbec-progress-${localDay()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function audioStore(
  id: string,
  blob?: Blob,
): Promise<Blob | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("speakbec-audio-v3", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("takes");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction("takes", blob ? "readwrite" : "readonly");
        const request = blob
          ? tx.objectStore("takes").put(blob, id)
          : tx.objectStore("takes").get(id);
        let result: Blob | undefined;
        request.onsuccess = () => {
          result = blob || request.result;
        };
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onabort = tx.onerror = () => {
          db.close();
          reject(tx.error || new Error("Audio transaction aborted"));
        };
      } catch (error) {
        db.close();
        reject(error);
      }
    };
  });
}

