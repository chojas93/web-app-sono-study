import { useState } from "react";
import { View } from "react-native";

import { InkView } from "@/src/components/ink-pad";
import { INK_W, type InkNote, useMyNotes } from "@/src/store/my-notes";
import { makeStyles, radius } from "@/src/theme";

// A handwritten page drawn at its parent's width; `maxH` crops long pages to a preview.
export function InkThumb({ note, maxH }: { note: InkNote; maxH?: number }) {
  const styles = useStyles();
  const [w, setW] = useState(0);
  const { inkPrefs } = useMyNotes();
  const full = (w * note.h) / INK_W;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[styles.frame, { backgroundColor: inkPrefs.paper, height: w ? Math.min(full, maxH ?? full) : maxH ?? 200 }]}>
      {w ? (
        <View style={{ width: w, height: full }}>
          <InkView strokes={note.strokes} h={note.h} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  frame: { width: "100%", borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: "hidden" },
}));
