import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { InkThumb } from "@/src/components/ink-thumb";
import { Ionicons, PressableScale, StackHeader } from "@/src/components/ui";
import { useMyNotes } from "@/src/store/my-notes";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { notesByChapter } from "@/src/utils/my-notes-index";

// All typed and handwritten notes in one place, grouped by chapter.
export default function MyNotesScreen() {
  const { notes, ink, loaded } = useMyNotes();
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const groups = notesByChapter(notes, ink);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <View style={styles.root} testID="my-notes-screen">
      <StackHeader title="My notes" subtitle={loaded ? `${total} section${total === 1 ? "" : "s"} with notes` : undefined} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}>
        {loaded && !total ? (
          <View style={styles.empty} testID="my-notes-empty">
            <View style={styles.emptyIcon}>
              <Ionicons name="document-text" size={36} color={colors.brandPrimary} />
            </View>
            <Text style={styles.emptyTitle}>No notes yet</Text>
            <Text style={styles.emptyText}>Open any chapter&apos;s study notes and tap “My notes” under a section, or write on the handwriting pad on a tablet.</Text>
          </View>
        ) : null}
        {groups.map(({ topic, items }) => {
          const accent = colors[topic.colorKey];
          return (
            <View key={topic.id} style={styles.group} testID={`my-notes-topic-${topic.id}`}>
              <View style={styles.groupHead}>
                <View style={[styles.dot, { backgroundColor: accent }]} />
                <Text style={styles.groupTitle} numberOfLines={1}>
                  {topic.title}
                </Text>
                <Text style={styles.count}>{items.length}</Text>
              </View>
              {items.map(({ section, text, ink: page }) => (
                <PressableScale key={section.id} testID={`my-notes-item-${section.id}`} onPress={() => router.push(`/my-notes/${section.id}`)} style={[styles.card, { borderLeftColor: accent }]}>
                  <View style={styles.cardHead}>
                    <Text style={styles.cardTitle} numberOfLines={2}>
                      {section.title}
                    </Text>
                    {page ? <Ionicons name="pencil" size={16} color={colors.muted} /> : null}
                    {text ? <Ionicons name="text" size={16} color={colors.muted} /> : null}
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </View>
                  {text ? (
                    <Text style={styles.preview} numberOfLines={3}>
                      {text}
                    </Text>
                  ) : null}
                  {page ? <InkThumb note={page} maxH={140} /> : null}
                </PressableScale>
              ))}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  content: { padding: spacing.lg, gap: spacing.xl, width: "100%", maxWidth: 720, alignSelf: "center" },
  group: { gap: spacing.sm },
  groupHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 36 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  groupTitle: { flex: 1, fontFamily: fonts.display, fontSize: 18, color: c.onSurface },
  count: { fontFamily: fonts.text, fontSize: 14, color: c.muted },
  card: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm, borderLeftWidth: 4 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 32 },
  cardTitle: { flex: 1, fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: c.onSurface },
  preview: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20, color: c.onSurfaceSecondary },
  empty: { alignItems: "center", gap: spacing.md, paddingTop: spacing.xl * 2, paddingHorizontal: spacing.lg },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceTertiary },
  emptyTitle: { fontFamily: fonts.display, fontSize: 20, color: c.onSurface },
  emptyText: { fontFamily: fonts.text, fontSize: 14, color: c.muted, textAlign: "center", lineHeight: 20 },
}));
