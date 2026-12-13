import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { InkThumb } from "@/src/components/ink-thumb";
import { Ionicons, PressableScale, StackHeader } from "@/src/components/ui";
import { sectionById } from "@/src/data";
import { useMyNotes } from "@/src/store/my-notes";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { topicOfSection } from "@/src/utils/my-notes-index";

// Full-screen reading view of one section's typed and handwritten notes.
export default function MyNoteReader() {
  const { sectionId } = useLocalSearchParams<{ sectionId: string }>();
  const { notes, ink } = useMyNotes();
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const section = sectionById[sectionId];
  const topic = topicOfSection(sectionId);
  const text = notes[sectionId]?.text.trim() ?? "";
  const page = ink[sectionId]?.strokes.length ? ink[sectionId] : undefined;

  return (
    <View style={styles.root} testID="my-note-reader">
      <StackHeader title={section?.title ?? "Note"} subtitle={topic?.title} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}>
        {topic ? (
          <PressableScale testID="my-note-open-section" onPress={() => router.push(`/topic/${topic.id}?section=${sectionId}`)} style={styles.openBtn}>
            <Ionicons name="book" size={18} color={colors.onBrandPrimary} />
            <Text style={[styles.openText, { color: colors.onBrandPrimary }]}>Open in study notes</Text>
          </PressableScale>
        ) : null}
        {text ? (
          <View style={styles.block}>
            <Text style={styles.label}>Typed note</Text>
            <Text style={styles.body} selectable testID="my-note-text">
              {text}
            </Text>
          </View>
        ) : null}
        {page ? (
          <View style={styles.block} testID="my-note-ink">
            <Text style={styles.label}>Handwritten</Text>
            <InkThumb note={page} />
          </View>
        ) : null}
        {!text && !page ? <Text style={styles.body}>This section has no notes yet.</Text> : null}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  content: { padding: spacing.lg, gap: spacing.lg, width: "100%", maxWidth: 820, alignSelf: "center" },
  openBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, minHeight: 48, borderRadius: radius.pill, backgroundColor: c.brandPrimary },
  openText: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700" },
  block: { gap: spacing.sm },
  label: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.muted, textTransform: "uppercase", letterSpacing: 0.8 },
  body: { fontFamily: fonts.text, fontSize: 17, lineHeight: 26, color: c.onSurface },
}));
