import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { storage } from "@/src/utils/storage";

// The learner's own notes for each study-guide section, saved on this device only.
const KEY = "sono_study_my_notes_v1";

export type MyNote = { text: string; updatedAt: string };

type Ctx = {
  notes: Record<string, MyNote>; // by section id
  loaded: boolean;
  setNote: (sectionId: string, text: string) => void;
  cleanNote: (sectionId: string) => void;
};

const NotesContext = createContext<Ctx | null>(null);

export function MyNotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Record<string, MyNote>>({});
  const [loaded, setLoaded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    storage.getItem(KEY, null as string | null).then((raw) => {
      if (raw) {
        try {
          setNotes(JSON.parse(raw));
        } catch {
          // corrupted data: start fresh
        }
      }
      setLoaded(true);
    });
  }, []);

  // Save shortly after typing stops, and right away when the app goes to the background so nothing is lost.
  const latest = useRef(notes);
  latest.current = notes;
  useEffect(() => {
    if (!loaded) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => storage.setItem(KEY, JSON.stringify(notes)), 400);
  }, [notes, loaded]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st !== "active" && loaded) {
        if (timer.current) clearTimeout(timer.current);
        storage.setItem(KEY, JSON.stringify(latest.current));
      }
    });
    return () => sub.remove();
  }, [loaded]);

  // Empty notes are removed (only when the editor closes, so a note may start with a space or blank line).
  const setNote = useCallback((sectionId: string, text: string) => {
    setNotes((all) => ({ ...all, [sectionId]: { text, updatedAt: new Date().toISOString() } }));
  }, []);
  const cleanNote = useCallback((sectionId: string) => {
    setNotes((all) => {
      if (!all[sectionId] || all[sectionId].text.trim()) return all;
      const next = { ...all };
      delete next[sectionId];
      return next;
    });
  }, []);

  const value = useMemo(() => ({ notes, loaded, setNote, cleanNote }), [notes, loaded, setNote, cleanNote]);
  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

export function useMyNotes() {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error("useMyNotes must be used inside MyNotesProvider");
  return ctx;
}
