import { topics } from "@/src/data";
import type { InkNote, MyNote } from "@/src/store/my-notes";

// Every section that has a typed or handwritten note, grouped by chapter (chapter and section order).
export function notesByChapter(notes: Record<string, MyNote>, ink: Record<string, InkNote>) {
  return topics
    .map((topic) => ({
      topic,
      items: topic.sections
        .map((section) => ({ section, text: notes[section.id]?.text.trim() ?? "", updatedAt: notes[section.id]?.updatedAt, ink: ink[section.id]?.strokes.length ? ink[section.id] : undefined }))
        .filter((x) => x.text || x.ink),
    }))
    .filter((g) => g.items.length);
}

export const topicOfSection = (sectionId: string) => topics.find((t) => t.sections.some((s) => s.id === sectionId));
