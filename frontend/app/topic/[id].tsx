import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SlideStrip } from "@/src/components/slides";
import { IconButton, Ionicons, PressableScale, ProgressBar, StackHeader } from "@/src/components/ui";
import { getTopic } from "@/src/data";
import type { Section } from "@/src/data/types";
import { hasNarration, useReadAloud } from "@/src/hooks/read-aloud";
import { SectionSketches } from "@/src/components/section-sketches";
import { SectionNotes } from "@/src/components/section-notes";
import { InkPad } from "@/src/components/ink-pad";
import { cheatsheets } from "@/src/data/cheatsheets";
import { PadToggles } from "@/src/components/pad-toggles";
import { useMyNotes } from "@/src/store/my-notes";
import { imageQuizCount, labelQuizCount, missedCount } from "@/src/data/quiz";
import { topicProgress, useProgress } from "@/src/store/progress";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const NO_SECTIONS: Section[] = [];
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function TopicScreen() {
  const { id, tab: initialTab, section: jumpTo } = useLocalSearchParams<{ id: string; tab?: string; section?: string }>();
  const topic = getTopic(id);
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { state, toggleRead, toggleBookmark, isBookmarked } = useProgress();
  const [tab, setTab] = useState<"notes" | "mnemonics">(initialTab === "mnemonics" ? "mnemonics" : "notes");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const reader = useReadAloud(topic?.id ?? "", topic?.sections ?? NO_SECTIONS);
  // Tablets: handwriting pad beside each section's material (scrolling pauses while writing).
  const { width: screenW } = useWindowDimensions();
  const tablet = screenW >= 600; // Android's tablet breakpoint (7–8" tablets ~600dp); iPad mini is 744pt
  const [drawing, setDrawing] = useState(false);
  const { inkPrefs } = useMyNotes();
  const showPad = tablet && inkPrefs.padOn;
  // Opened from "My notes": scroll to that section once it has been laid out.
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const jumped = useRef(false);

  if (!topic) {
    return (
      <View style={styles.root}>
        <StackHeader title="Topic not found" />
      </View>
    );
  }
  const accent = colors[topic.colorKey];
  const p = topicProgress(state, topic);
  const allCollapsed = topic.sections.every((s) => collapsed[s.id]);
  const toggleAll = () => setCollapsed(allCollapsed ? {} : Object.fromEntries(topic.sections.map((s) => [s.id, true])));
  const imageQuiz = state.quizzes[`${topic.id}:image`];
  const nImageQ = imageQuizCount(topic.id);
  const labelQuiz = state.quizzes[`${topic.id}:label`];
  const nLabelQ = labelQuizCount(topic.id);
  const bookQuiz = state.quizzes[`${topic.id}:book`];
  const nBook = topic.quiz.filter((q) => q.source === "textbook").length;
  const nMissed = missedCount([topic.id], state.missed);

  return (
    <View style={styles.root} testID="topic-screen">
      <StackHeader title={topic.title} subtitle={topic.chapter} />
      <View style={styles.segWrap}>
        {(["notes", "mnemonics"] as const).map((k) => {
          const active = tab === k;
          return (
            <PressableScale key={k} testID={`topic-tab-${k}`} onPress={() => { reader.stop(); setTab(k); }} style={[styles.seg, active && { backgroundColor: colors.surface }]}>
              <Text style={[styles.segText, active && { color: colors.onSurface }]}>{k === "notes" ? `Notes (${topic.sections.length})` : `Mnemonics (${topic.mnemonics.length})`}</Text>
            </PressableScale>
          );
        })}
      </View>
      {tab === "notes" ? (
        <View style={styles.notesBar}>
          <PressableScale testID="read-all-notes-button" onPress={reader.toggleAll} style={[styles.listenAll, { backgroundColor: reader.all ? colors.brandPrimary : colors.surfaceTertiary }]}>
            <Ionicons name={reader.all ? "stop" : "volume-high"} size={18} color={reader.all ? colors.onBrandPrimary : colors.brandPrimary} />
            <Text style={[styles.collapseText, { color: reader.all ? colors.onBrandPrimary : colors.brandPrimary }]}>{reader.all ? "Stop reading" : "Listen to all notes"}</Text>
          </PressableScale>
          <PressableScale testID="toggle-collapse-all-button" onPress={toggleAll} style={styles.collapseAll}>
            <Ionicons name={allCollapsed ? "expand" : "contract"} size={18} color={colors.brandPrimary} />
            <Text style={[styles.collapseText, { color: colors.brandPrimary }]}>{allCollapsed ? "Expand all" : "Minimize all"}</Text>
          </PressableScale>
        </View>
      ) : null}
      {tab === "notes" && tablet ? <PadToggles /> : null}
      {tab === "notes" && reader.resumeSpot && !reader.active ? (
        <PressableScale testID="resume-listening-button" onPress={reader.resume} style={[styles.resumeBtn, { borderColor: accent }]}>
          <Ionicons name="play-circle" size={22} color={accent} />
          <View style={{ flex: 1 }}>
            <Text style={styles.collapseText}>Resume listening</Text>
            <Text style={styles.progressLabel} numberOfLines={1} testID="resume-listening-spot">
              {topic.sections.find((x) => x.id === reader.resumeSpot?.sectionId)?.title} · {fmtTime(reader.resumeSpot.position)}
            </Text>
          </View>
        </PressableScale>
      ) : null}
      {tab === "notes" && reader.error ? (
        <Text style={[styles.collapseText, { color: colors.error, paddingHorizontal: spacing.lg }]} testID="read-aloud-error">
          {reader.error}
        </Text>
      ) : null}
      <KeyboardAwareScrollView ref={scrollRef} scrollEnabled={!drawing} bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}>
        <View style={styles.progressCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.progressLabel}>Topic progress</Text>
            <Text style={styles.progressPct} testID="topic-progress-pct">
              {p.pct}%
            </Text>
          </View>
          <ProgressBar value={p.pct} color={accent} />
        </View>

        <View style={styles.actions}>
          <PressableScale testID="open-flashcards-button" onPress={() => router.push(`/flashcards/${topic.id}`)} style={[styles.action, { backgroundColor: accent }]}>
            <Ionicons name="albums" size={26} color={colors.onTopic} />
            <Text style={styles.actionTitle}>Flashcards</Text>
            <Text style={styles.actionSub}>
              {p.known}/{topic.flashcards.length} known
            </Text>
          </PressableScale>
          <PressableScale testID="open-quiz-button" onPress={() => router.push(`/quiz/${topic.id}`)} style={[styles.action, { backgroundColor: colors.brandSecondary }]}>
            <Ionicons name="help-circle" size={26} color={colors.onTopic} />
            <Text style={styles.actionTitle}>Quiz</Text>
            <Text style={styles.actionSub}>{p.quiz ? `Best ${p.quiz.best}/${p.quiz.total}` : `20 of ${topic.quiz.length} questions`}</Text>
          </PressableScale>
        </View>
        <View style={styles.extraRow}>
          <PressableScale testID="open-textbook-review-button" onPress={() => router.push(`/quiz/${topic.id}?mode=book&count=60`)} style={[styles.extraBtn, { borderColor: accent }]}>
            <Ionicons name="book" size={20} color={accent} />
            <Text style={styles.extraTitle}>Textbook review</Text>
            <Text style={styles.progressLabel}>{bookQuiz ? `Best ${bookQuiz.best}/${bookQuiz.total}` : `All ${nBook} chapter questions`}</Text>
          </PressableScale>
          <PressableScale
            testID="open-weak-review-button"
            disabled={nMissed === 0}
            onPress={() => router.push(`/quiz/weak?topics=${topic.id}&count=${nMissed}&mode=weak`)}
            style={[styles.extraBtn, { borderColor: nMissed ? colors.error : colors.border, opacity: nMissed ? 1 : 0.6 }]}
          >
            <Ionicons name="medkit" size={20} color={nMissed ? colors.error : colors.muted} />
            <Text style={styles.extraTitle}>Weak spots</Text>
            <Text style={styles.progressLabel} testID="topic-missed-count">{nMissed ? `${nMissed} missed to retry` : "No missed questions"}</Text>
          </PressableScale>
        </View>
        {cheatsheets[topic.id] ? (
          <PressableScale testID="open-cheatsheet-button" onPress={() => router.push(`/cheatsheet/${topic.id}`)} style={[styles.imageQuizBtn, { borderColor: accent }]}>
            <Ionicons name="reader" size={22} color={accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.extraTitle}>Pathology cheat sheet</Text>
              <Text style={styles.progressLabel}>{cheatsheets[topic.id].length} pathologies at a glance</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </PressableScale>
        ) : null}
        {nImageQ > 0 ? (
          <PressableScale testID="open-image-quiz-button" onPress={() => router.push(`/quiz/${topic.id}?mode=image&count=${nImageQ}`)} style={[styles.imageQuizBtn, { borderColor: accent }]}>
            <Ionicons name="images" size={22} color={accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Image quiz</Text>
              <Text style={styles.progressLabel}>{imageQuiz ? `Best ${imageQuiz.best}/${imageQuiz.total}` : `Name the finding in ${nImageQ} slide images`}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </PressableScale>
        ) : null}
        {nLabelQ > 0 ? (
          <PressableScale testID="open-label-quiz-button" onPress={() => router.push(`/quiz/${topic.id}?mode=label&count=20`)} style={[styles.imageQuizBtn, { borderColor: accent }]}>
            <Ionicons name="git-network" size={22} color={accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Label the diagram</Text>
              <Text style={styles.progressLabel}>{labelQuiz ? `Best ${labelQuiz.best}/${labelQuiz.total}` : `${Math.min(20, nLabelQ)} of ${nLabelQ} numbered structures on anatomy diagrams`}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </PressableScale>
        ) : null}

        {tab === "notes"
          ? topic.sections.map((s, i) => {
              const read = !!state.readSections[s.id];
              const saved = isBookmarked(s.id);
              const isCollapsed = !!collapsed[s.id];
              const speaking = reader.active === s.id;
              return (
                <Animated.View entering={FadeIn.delay(Math.min(i, 10) * 30)} key={s.id}
                  onLayout={s.id === jumpTo ? (e) => {
                    if (jumped.current) return;
                    jumped.current = true;
                    const y = e.nativeEvent.layout.y;
                    setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.sm), animated: true }), 350);
                  } : undefined}
                  style={[styles.section, read && { borderColor: colors.success }, speaking && { borderColor: accent }]} testID={`section-card-${s.id}`}>
                  <View style={styles.rowBetween}>
                    <PressableScale testID={`section-collapse-${s.id}`} onPress={() => setCollapsed((c) => ({ ...c, [s.id]: !c[s.id] }))} style={styles.sectionHead}>
                      <Ionicons name={isCollapsed ? "chevron-forward" : "chevron-down"} size={18} color={colors.muted} />
                      <Text style={styles.sectionTitle}>{s.title}</Text>
                      {read && isCollapsed ? <Ionicons name="checkmark-circle" size={18} color={colors.success} /> : null}
                    </PressableScale>
                    {hasNarration(s.id) ? (
                      <IconButton
                        testID={`section-speak-${s.id}`}
                        name={speaking ? (reader.loadingId === s.id ? "hourglass-outline" : "stop") : "volume-high-outline"}
                        color={speaking ? colors.onBrandPrimary : colors.onSurfaceTertiary}
                        bg={speaking ? colors.brandPrimary : colors.surfaceTertiary}
                        onPress={() => reader.toggleSection(s.id)}
                      />
                    ) : null}
                    <IconButton
                      testID={`section-bookmark-${s.id}`}
                      name={saved ? "bookmark" : "bookmark-outline"}
                      color={saved ? colors.brandPrimary : colors.onSurfaceTertiary}
                      bg={colors.surfaceTertiary}
                      onPress={() => toggleBookmark("section", s.id, topic.id)}
                    />
                  </View>
                  {isCollapsed ? null : (
                  <View style={showPad ? styles.split : styles.stack}>
                  <View style={styles.material}>
                  {s.points.map((pt, j) => (
                    <View key={j} style={styles.point}>
                      <View style={[styles.dot, { backgroundColor: accent }]} />
                      <Text style={styles.pointText}>{pt}</Text>
                    </View>
                  ))}
                  <SectionNotes sectionId={s.id} accent={accent} />
                  <SlideStrip images={s.images} testIDPrefix={`section-${s.id}`} />
                  <SectionSketches section={s} />
                  <PressableScale
                    testID={`section-read-toggle-${s.id}`}
                    onPress={() => toggleRead(s.id)}
                    style={[styles.readBtn, read ? { backgroundColor: colors.success } : { backgroundColor: colors.surfaceTertiary }]}
                  >
                    <Ionicons name={read ? "checkmark-circle" : "ellipse-outline"} size={20} color={read ? colors.onSuccess : colors.onSurfaceTertiary} />
                    <Text style={[styles.readText, { color: read ? colors.onSuccess : colors.onSurfaceTertiary }]}>{read ? "Read" : "Mark as read"}</Text>
                  </PressableScale>
                  </View>
                  {showPad ? (
                    <View style={styles.padCol}>
                      <InkPad sectionId={s.id} onDrawing={setDrawing} />
                    </View>
                  ) : null}
                  </View>
                  )}
                </Animated.View>
              );
            })
          : topic.mnemonics.map((m, i) => {
              const saved = isBookmarked(m.id);
              return (
                <Animated.View entering={FadeIn.delay(i * 40)} key={m.id} style={[styles.mnemonic, { backgroundColor: accent + "26", borderColor: accent }]} testID={`mnemonic-card-${m.id}`}>
                  <View style={styles.rowBetween}>
                    <View style={styles.mnemonicHead}>
                      <Ionicons name="bulb" size={20} color={accent} />
                      <Text style={styles.mnemonicTitle}>{m.title}</Text>
                    </View>
                    <IconButton
                      testID={`mnemonic-bookmark-${m.id}`}
                      name={saved ? "bookmark" : "bookmark-outline"}
                      color={saved ? colors.brandPrimary : colors.onSurfaceTertiary}
                      bg={colors.surface}
                      onPress={() => toggleBookmark("mnemonic", m.id, topic.id)}
                    />
                  </View>
                  <Text style={styles.device}>{m.device}</Text>
                  <Text style={styles.meaning}>{m.meaning}</Text>
                </Animated.View>
              );
            })}
        {tab === "mnemonics" ? <Text style={styles.footnote}>Some mnemonics are memory aids created for this guide.</Text> : null}
      </KeyboardAwareScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  segWrap: { flexDirection: "row", margin: spacing.lg, marginBottom: spacing.sm, padding: spacing.xs, backgroundColor: c.surfaceTertiary, borderRadius: radius.pill },
  seg: { flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  segText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700", color: c.muted },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  progressCard: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  progressLabel: { fontFamily: fonts.text, fontSize: 14, color: c.muted },
  progressPct: { fontFamily: fonts.display, fontSize: 18, fontWeight: "500", color: c.onSurface },
  actions: { flexDirection: "row", gap: spacing.md },
  action: { flex: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs, minHeight: 110 },
  actionTitle: { fontFamily: fonts.display, fontSize: 18, fontWeight: "500", color: c.onTopic },
  actionSub: { fontFamily: fonts.text, fontSize: 13, color: c.onTopic },
  section: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, borderWidth: 1.5, borderColor: "transparent" },
  stack: { gap: spacing.sm },
  split: { flexDirection: "row", alignItems: "flex-start", gap: spacing.lg },
  material: { flex: 1, gap: spacing.sm },
  padCol: { flex: 1 },
  extraRow: { flexDirection: "row", gap: spacing.md },
  extraBtn: { flex: 1, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1.5, backgroundColor: c.surfaceSecondary, gap: spacing.xs },
  extraTitle: { fontFamily: fonts.display, fontSize: 16, fontWeight: "500", color: c.onSurface },
  sectionHead: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  notesBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, gap: spacing.sm },
  resumeBtn: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginHorizontal: spacing.lg, marginTop: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1.5 },
  listenAll: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill },
  collapseAll: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.sm },
  collapseText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700" },
  imageQuizBtn: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1.5, backgroundColor: c.surfaceSecondary },
  sectionTitle: { fontFamily: fonts.display, fontSize: 18, fontWeight: "500", color: c.onSurface, flex: 1 },
  point: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 8 },
  pointText: { flex: 1, fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: c.onSurfaceSecondary },
  readBtn: { flexDirection: "row", alignItems: "center", gap: spacing.sm, alignSelf: "flex-start", minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill, marginTop: spacing.xs },
  readText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700" },
  mnemonic: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, borderWidth: 1.5 },
  mnemonicHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 },
  mnemonicTitle: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.onSurfaceTertiary, textTransform: "uppercase", letterSpacing: 0.8, flex: 1 },
  device: { fontFamily: fonts.display, fontSize: 22, fontWeight: "500", color: c.onSurface },
  meaning: { fontFamily: fonts.text, fontSize: 15, lineHeight: 22, color: c.onSurfaceSecondary },
  footnote: { fontFamily: fonts.text, fontSize: 12, color: c.muted, textAlign: "center" },
}));
