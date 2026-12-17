import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Ionicons, PressableScale, StackHeader } from "@/src/components/ui";
import { type ExamId, exams } from "@/src/data/midterm";
import { examMissed } from "@/src/data/quiz";
import { useProgress } from "@/src/store/progress";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

// Overview of a personal review exam (midterm or final): full exam, each section, and missed-question review.
export function ExamReview({ exam }: { exam: ExamId }) {
  const { title, questions, sections } = exams[exam];
  const label = exam === "final" ? "final" : "midterm";
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { state } = useProgress();
  const nMissed = examMissed(exam, state.missed).length;
  const rows = [{ key: "all", label: `Full ${label} (all sections)`, count: questions.length }].concat(
    sections.map((s) => ({ key: s, label: s, count: questions.filter((q) => q.section === s).length })),
  );

  return (
    <View style={styles.root} testID={`${exam}-screen`}>
      <StackHeader title={title} subtitle="Personal review" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}>
        <View style={styles.info}>
          <Ionicons name="school" size={22} color={colors.brandPrimary} />
          <Text style={styles.infoText}>
            {exam === "final" ? "Your final exam review" : "Your class midterm"}, kept separate from the textbook chapters. After each answer you will see why every choice is right or wrong.
          </Text>
        </View>
        <PressableScale
          testID={`${exam}-missed-review-button`}
          onPress={() => router.push(`/quiz/${exam}?topics=missed`)}
          style={[styles.row, styles.missedRow, { opacity: nMissed ? 1 : 0.6 }]}
        >
          <Ionicons name="refresh-circle" size={28} color={colors.error} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Review missed questions</Text>
            <Text style={styles.rowSub} testID={`${exam}-missed-count`}>
              {nMissed ? `Retry ${nMissed} ${label} question${nMissed === 1 ? "" : "s"} you got wrong` : `${label === "final" ? "Final" : "Midterm"} questions you miss will appear here`}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </PressableScale>
        <PressableScale testID={`${exam}-flashcards-button`} onPress={() => router.push(`/flashcards/${exam}`)} style={[styles.row, { borderWidth: 1.5, borderColor: colors.brandPrimary }]}>
          <Ionicons name="albums" size={26} color={colors.brandPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Flashcards</Text>
            <Text style={styles.rowSub}>All {questions.length} questions as cards · answer and why on the back</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </PressableScale>
        {rows.map((r) => {
          const rec = state.quizzes[r.key === "all" ? exam : `${exam}:${r.key}`];
          return (
            <PressableScale key={r.key} testID={`${exam}-section-${r.key}`} onPress={() => router.push(`/quiz/${exam}?topics=${encodeURIComponent(r.key)}`)} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{r.label}</Text>
                <Text style={styles.rowSub}>
                  {r.count} questions{rec ? ` · Best ${rec.best}/${rec.total}` : ""}
                </Text>
              </View>
              <PressableScale testID={`${exam}-cards-${r.key}`} onPress={() => router.push(r.key === "all" ? `/flashcards/${exam}` : `/flashcards/${exam}?section=${encodeURIComponent(r.key)}`)} style={styles.cardsBtn}>
                <Ionicons name="albums-outline" size={16} color={colors.brandPrimary} />
                <Text style={[styles.cardsText, { color: colors.brandPrimary }]}>Cards</Text>
              </PressableScale>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </PressableScale>
          );
        })}
        <Text style={styles.note}>{exam === "final" ? "The quiz files have" : "The quiz PDF has"} no answer key, so the answers and explanations were written by AI from standard sonography references. Check them against your class notes.</Text>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  cardsBtn: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: c.brandPrimary },
  cardsText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700" },
  root: { flex: 1, backgroundColor: c.surface },
  content: { padding: spacing.lg, gap: spacing.md },
  info: { flexDirection: "row", gap: spacing.md, backgroundColor: c.brandTertiary, borderRadius: radius.lg, padding: spacing.lg },
  infoText: { flex: 1, fontFamily: fonts.text, fontSize: 14, lineHeight: 20, color: c.onBrandTertiary },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, minHeight: 64 },
  missedRow: { borderWidth: 1.5, borderColor: c.error },
  rowTitle: { fontFamily: fonts.display, fontSize: 17, fontWeight: "500", color: c.onSurface },
  rowSub: { fontFamily: fonts.text, fontSize: 13, color: c.muted },
  note: { fontFamily: fonts.text, fontSize: 12, color: c.muted, textAlign: "center", lineHeight: 18 },
}));
