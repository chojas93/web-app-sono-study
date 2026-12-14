import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import type { Stroke } from "@/src/store/sketches";
import { storage } from "@/src/utils/storage";

// The learner's own notes for each study-guide section, saved on this device only.
const KEY = "sono_study_my_notes_v1";
const INK_KEY = "sono_study_handwriting_v1";
export const INK_W = 600; // handwriting coordinate width; height grows with "More space"
export const INK_DEFAULT_H = 800;

export type MyNote = { text: string; updatedAt: string };
export type InkNote = { strokes: Stroke[]; h: number };
export type InkPrefs = { stylusOnly: boolean; size: number; padOn: boolean; highlighter: boolean; paper: string };
const PREFS_KEY = "sono_study_handwriting_prefs_v1";
const DEFAULT_PREFS: InkPrefs = { stylusOnly: false, size: 3.5, padOn: true, highlighter: true, paper: "#FFFFFF" };

type Ctx = {
  notes: Record<string, MyNote>; // by section id
  loaded: boolean;
  ink: Record<string, InkNote>;
  setInk: (sectionId: string, note: InkNote | null) => void;
  setNote: (sectionId: string, text: string) => void;
  cleanNote: (sectionId: string) => void;
  inkPrefs: InkPrefs;
  setInkPrefs: (patch: Partial<InkPrefs>) => void;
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

  // Handwritten (stylus) notes per section, shown beside the material on tablets.
  const [ink, setInkState] = useState<Record<string, InkNote>>({});
  const inkLoaded = useRef(false);
  useEffect(() => {
    storage.getItem(INK_KEY, null as string | null).then((raw) => {
      try {
        if (raw) setInkState(JSON.parse(raw));
      } catch {
        // corrupted data: start fresh
      }
      inkLoaded.current = true;
    });
  }, []);
  const setInk = useCallback((sectionId: string, note: InkNote | null) => {
    setInkState((all) => {
      const next = { ...all };
      if (note && (note.strokes.length || note.h > INK_DEFAULT_H)) next[sectionId] = note;
      else delete next[sectionId];
      if (inkLoaded.current) storage.setItem(INK_KEY, JSON.stringify(next)); // strokes change only on pen-up, so save right away
      return next;
    });
  }, []);

  // Pad settings shared by every handwriting pad (stylus-only palm rejection, pen size).
  const [inkPrefs, setPrefsState] = useState<InkPrefs>(DEFAULT_PREFS);
  useEffect(() => {
    storage.getItem(PREFS_KEY, null as string | null).then((raw) => {
      try {
        if (raw) setPrefsState({ ...DEFAULT_PREFS, ...JSON.parse(raw) });
      } catch {
        // corrupted data: keep defaults
      }
    });
  }, []);
  const setInkPrefs = useCallback((patch: Partial<InkPrefs>) => {
    setPrefsState((p) => {
      const next = { ...p, ...patch };
      storage.setItem(PREFS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ notes, loaded, setNote, cleanNote, ink, setInk, inkPrefs, setInkPrefs }),
    [notes, loaded, setNote, cleanNote, ink, setInk, inkPrefs, setInkPrefs],
  );
  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

export function useMyNotes() {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error("useMyNotes must be used inside MyNotesProvider");
  return ctx;
}
