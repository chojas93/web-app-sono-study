import type { Question } from "@/src/data/types";
import { storage } from "@/src/utils/storage";

// Unfinished quizzes, saved on this device so a quiz can be continued later (one per quiz type/selection).
const KEY = "sono_study_quiz_sessions_v1";

export type QuizSession = {
  questions: Question[]; // exact questions and answer order the user was taking
  index: number;
  score: number;
  submitted: boolean;
  selected: number | null;
  missedIds: string[];
  at: string;
};

let chain: Promise<unknown> = Promise.resolve(); // serialize writes so sessions never overwrite each other

const readAll = async (): Promise<Record<string, QuizSession>> => {
  const raw = await storage.getItem(KEY, null as string | null);
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const getQuizSession = async (key: string) => {
  await chain;
  return (await readAll())[key] ?? null;
};

export const saveQuizSession = (key: string, session: QuizSession | null) => {
  chain = chain.then(async () => {
    const all = await readAll();
    if (session) all[key] = session;
    else delete all[key];
    await storage.setItem(KEY, JSON.stringify(all));
  });
  return chain;
};
