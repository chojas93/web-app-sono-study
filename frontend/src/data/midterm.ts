import finalRaw from "./final.json";
import raw from "./midterm.json";
import type { Question } from "./types";

type RawMid = { section: string; q: string; options: string[]; answer: number; explanations: string[] };
export type ExamId = "midterm" | "final";
export type ExamQuestion = Question & { section: string };

const toQuestions = (exam: ExamId, list: RawMid[]): ExamQuestion[] =>
  list.map((m, i) => ({
    id: `${exam}-${i + 1}`,
    topicId: exam,
    section: m.section,
    q: m.q,
    options: m.options,
    answer: m.answer,
    explanation: m.explanations[m.answer],
    optionExplanations: m.explanations,
  }));

const sectionsOf = (qs: ExamQuestion[]) => Array.from(new Set(qs.map((q) => q.section)));

// Personal review exams from the user's class quizzes — kept separate from the textbook chapters.
// Midterm: "Midterm quiz 1.pdf". Final: the Face & Neck, GI Tract & Abdominal Wall and Abdominal Vasculature quizzes.
export const midtermQuestions = toQuestions("midterm", raw as RawMid[]);
export const finalQuestions = toQuestions("final", finalRaw as RawMid[]);

export const exams: Record<ExamId, { title: string; questions: ExamQuestion[]; sections: string[] }> = {
  midterm: { title: "Midterm Quiz 1", questions: midtermQuestions, sections: sectionsOf(midtermQuestions) },
  final: { title: "Final Exam Review", questions: finalQuestions, sections: sectionsOf(finalQuestions) },
};
export const isExamId = (id: string): id is ExamId => id === "midterm" || id === "final";
