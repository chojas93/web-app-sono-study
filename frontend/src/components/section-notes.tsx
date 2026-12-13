import { useState } from "react";
import { Text, TextInput, View } from "react-native";

import { Ionicons, PressableScale } from "@/src/components/ui";
import { useMyNotes } from "@/src/store/my-notes";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

// "My notes" for one study-guide section: a writing space right under the material, saved automatically.
export function SectionNotes({ sectionId, accent }: { sectionId: string; accent: string }) {
  const { notes, setNote, cleanNote } = useMyNotes();
  const { colors } = useTheme();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const note = notes[sectionId]?.text.trim() ? notes[sectionId] : undefined;

  if (!open) {
    return note ? (
      <PressableScale testID={`section-my-note-${sectionId}`} onPress={() => setOpen(true)} style={[styles.saved, { borderLeftColor: accent }]}>
        <View style={styles.head}>
          <Ionicons name="create" size={16} color={accent} />
          <Text style={[styles.label, { color: accent }]}>My notes</Text>
          <Text style={styles.edit}>Tap to edit</Text>
        </View>
        <Text style={styles.noteText} testID={`section-my-note-text-${sectionId}`}>
          {note.text}
        </Text>
      </PressableScale>
    ) : (
      <PressableScale testID={`section-add-note-${sectionId}`} onPress={() => setOpen(true)} style={styles.addBtn}>
        <Ionicons name="create-outline" size={18} color={colors.brandPrimary} />
        <Text style={[styles.addText, { color: colors.brandPrimary }]}>Add my notes</Text>
      </PressableScale>
    );
  }

  return (
    <View style={[styles.editor, { borderColor: accent }]} testID={`section-note-editor-${sectionId}`}>
      <View style={styles.head}>
        <Ionicons name="create" size={16} color={accent} />
        <Text style={[styles.label, { color: accent }]}>My notes</Text>
        <Text style={styles.edit}>Saved automatically</Text>
      </View>
      <TextInput
        testID={`section-note-input-${sectionId}`}
        value={notes[sectionId]?.text ?? ""}
        onChangeText={(t) => setNote(sectionId, t)}
        placeholder="Write your own notes for this section…"
        placeholderTextColor={colors.muted}
        multiline
        autoFocus
        textAlignVertical="top"
        style={styles.input}
      />
      <PressableScale testID={`section-note-done-${sectionId}`} onPress={() => { cleanNote(sectionId); setOpen(false); }} style={[styles.done, { backgroundColor: accent }]}>
        <Ionicons name="checkmark" size={18} color={colors.onBrandPrimary} />
        <Text style={[styles.addText, { color: colors.onBrandPrimary }]}>Done</Text>
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  head: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  label: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700" },
  edit: { marginLeft: "auto", fontFamily: fonts.text, fontSize: 12, color: c.muted },
  saved: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderLeftWidth: 4, backgroundColor: c.surfaceTertiary },
  noteText: { fontFamily: fonts.text, fontSize: 15, lineHeight: 22, color: c.onSurface },
  addBtn: { flexDirection: "row", alignItems: "center", gap: spacing.sm, alignSelf: "flex-start", minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.brandPrimary },
  addText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "600" },
  editor: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1.5, backgroundColor: c.surface },
  input: { minHeight: 120, fontFamily: fonts.text, fontSize: 15, lineHeight: 22, color: c.onSurface, padding: 0 },
  done: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, alignSelf: "flex-end", minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill },
}));
