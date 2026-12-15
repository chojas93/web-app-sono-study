import { router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SlideViewer } from "@/src/components/slides";
import { Button, Ionicons, PressableScale, ProgressBar, StackHeader } from "@/src/components/ui";
import { getTopic } from "@/src/data";
import { exams, isExamId } from "@/src/data/midterm";
import { buildQuiz, QuizMode, shuffle } from "@/src/data/quiz";
import { slides } from "@/src/data/slides";
import type { Question } from "@/src/data/types";
import { useProgress } from "@/src/store/progress";
import { getQuizSession, type QuizSession, saveQuizSession } from "@/src/store/quiz-sessions";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

function prepare(qs: Question[]) {
  return shuffle(qs).map(shuffleOptions);
}

// Shuffle answer choices (keeping per-option explanations aligned); True/False keeps its order.
function shuffleOptions(q: Question): Question {
  const isTF = q.options.length === 2 && q.options.every((o) => /^(true|false)$/i.test(o.trim()));
  const perm = isTF ? q.options.map((_, i) => i) : shuffle(q.options.map((_, i) => i));
  return {
    ...q,
    options: perm.map((i) => q.options[i]),
    answer: perm.indexOf(q.answer),
    optionExplanations: q.optionExplanations ? perm.map((i) => q.optionExplanations![i]) : undefined,
  };
}

export default function QuizScreen() {
  const { id, topics: tp, count: cp, mode: mp } = useLocalSearchParams<{ id: string; topics?: string; count?: string; mode?: string }>();
  const topic = getTopic(id);
  const isMock = id === "mock" || id === "weak";
  const isMidterm = isExamId(id); // midterm or final review exam
  const exam = isMidterm ? id : undefined;
  const config = useMemo(
    () => ({
      topicIds: isMidterm ? [tp ?? "all"] : isMock ? (tp ?? "").split(",").filter(Boolean) : [id],
      count: Number(cp) || 20,
      exam,
      mode: (isMidterm ? "midterm" : mp === "image" || mp === "book" || mp === "weak" || mp === "label" ? mp : "mixed") as QuizMode,
    }),
    [isMock, isMidterm, exam, tp, id, cp, mp],
  );
  const recordId = isMidterm ? (config.topicIds[0] === "all" ? id : `${id}:${config.topicIds[0]}`) : config.mode === "weak" ? "weak" : isMock ? `mock:${config.count}` : config.mode === "image" ? `${id}:image` : config.mode === "label" ? `${id}:label` : config.mode === "book" ? `${id}:book` : id;
  const title = exam ? exams[exam].title : config.mode === "weak" ? "Weak spot review" : isMock ? "Mock exam" : config.mode === "image" ? "Image quiz" : config.mode === "label" ? "Label the diagram" : config.mode === "book" ? "Textbook review" : "Quiz";
  const subtitle = isMidterm
    ? config.topicIds[0] === "all" ? "Personal review · all sections" : config.topicIds[0] === "missed" ? "Missed questions review" : `Personal review · ${config.topicIds[0]}`
    : isMock && config.topicIds.length !== 1 ? `${config.topicIds.length} chapters` : (topic?.title ?? getTopic(config.topicIds[0])?.title ?? "");
  const { state: progressState, markAnswer, loaded } = useProgress();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { state, recordQuiz } = useProgress();
  const load = () => {
    const qs = buildQuiz({ ...config, missed: progressState.missed });
    return isMidterm ? qs.map(shuffleOptions) : prepare(qs);
  };
  const [questions, setQuestions] = useState<Question[]>(load);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [missed, setMissed] = useState<Question[]>([]);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const recorded = useRef(false);
  const [zoom, setZoom] = useState(false);

  // Saved misses load from device storage asynchronously; rebuild once they arrive (before any answer).
  useEffect(() => {
    if (resumed.current) return;
    if (loaded && (config.mode === "weak" || config.topicIds[0] === "missed")) setQuestions(load());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  // Continue where you left off: unfinished quizzes are saved after every answer.
  const sessionKey = `${recordId}|${tp ?? ""}|${mp ?? ""}`;
  const [pending, setPending] = useState<QuizSession | null>(null);
  const sessionReady = useRef(false); // don't save until we've checked for a saved session
  const resumed = useRef(false);
  useEffect(() => {
    getQuizSession(sessionKey).then((s) => {
      if (s?.questions?.length && (s.index > 0 || s.submitted)) setPending(s);
      sessionReady.current = true;
    });
  }, [sessionKey]);
  useEffect(() => {
    if (!sessionReady.current || pending) return;
    if (finished) {
      saveQuizSession(sessionKey, null);
      return;
    }
    if (index === 0 && !submitted) return;
    saveQuizSession(sessionKey, { questions, index, score, submitted, selected, missedIds: missed.map((m) => m.id), at: new Date().toISOString() });
  }, [sessionKey, questions, index, score, submitted, selected, missed, finished, pending]);

  const continueSession = () => {
    if (!pending) return;
    resumed.current = true;
    setQuestions(pending.questions);
    setIndex(Math.min(pending.index, pending.questions.length - 1));
    setScore(pending.score);
    setSubmitted(pending.submitted);
    setSelected(pending.selected);
    setMissed(pending.questions.filter((x) => pending.missedIds.includes(x.id)));
    setPending(null);
  };
  const startOver = () => {
    saveQuizSession(sessionKey, null);
    setPending(null);
  };

  if (!topic && !isMock && !isMidterm) return <StackHeader title="Topic not found" />;
  if (questions.length === 0 && !pending)
    return (
      <View style={styles.root} testID="quiz-empty">
        <StackHeader title={title} subtitle={subtitle} />
        <Text style={[styles.explain, { padding: spacing.xl, textAlign: "center" }]}>{isMidterm && config.topicIds[0] === "missed" ? `No missed ${id} questions — nice work! Any ${id} question you get wrong will show up here.` : config.mode === "weak" ? "No missed questions — great job! Answer quizzes and any wrong answers will show up here." : "No questions available for this selection yet."}</Text>
      </View>
    );
  const accent = topic ? colors[topic.colorKey] : colors.brandPrimary;
  const q = questions[index];
  const total = questions.length;

  const submit = () => {
    if (selected === null) return;
    setSubmitted(true);
    markAnswer(q.id, selected === q.answer);
    if (selected === q.answer) setScore((s) => s + 1);
    else setMissed((m) => [...m, q]);
  };
  const next = () => {
    if (index + 1 >= total) {
      if (recorded.current) return;
      recorded.current = true;
      recordQuiz(recordId, score, total);
      setFinished(true);
      return;
    }
    setIndex((i) => i + 1);
    setSelected(null);
    setSubmitted(false);
  };
  const retry = () => {
    saveQuizSession(sessionKey, null);
    setQuestions(load());
    setIndex(0);
    setSelected(null);
    setSubmitted(false);
    setMissed([]);
    setScore(0);
    setFinished(false);
    recorded.current = false;
  };

  if (finished) {
    const pct = Math.round((score / total) * 100);
    const best = state.quizzes[recordId]?.best ?? score;
    return (
      <View style={styles.root} testID="quiz-results">
        <StackHeader title="Results" subtitle={isMock ? "Mock exam" : subtitle} />
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}>
          <Animated.View entering={FadeInDown} style={[styles.resultCard, { backgroundColor: pct >= 70 ? colors.success : colors.brandPrimary }]}>
            <Ionicons name={pct >= 70 ? "trophy" : "school"} size={44} color={colors.onSuccess} />
            <Text style={styles.resultScore} testID="quiz-final-score">
              {score}/{total}
            </Text>
            <Text style={styles.resultText}>{pct >= 90 ? "Outstanding!" : pct >= 70 ? "Great work!" : "Keep practicing — you've got this!"}</Text>
            <Text style={styles.resultText} testID="quiz-best-score">
              Best: {best}/{total}
            </Text>
          </Animated.View>
          {missed.length > 0 ? <Text style={styles.h2}>Review missed questions</Text> : null}
          {missed.map((m) => (
            <View key={m.id} style={styles.missed} testID={`missed-${m.id}`}>
              <Text style={styles.missedQ}>{m.q}</Text>
              <Text style={[styles.missedA, { color: colors.success }]}>✓ {m.options[m.answer]}</Text>
              <Text style={styles.explain}>{m.explanation}</Text>
            </View>
          ))}
          <Button testID="quiz-retry-button" label="Retry quiz" icon="refresh" onPress={retry} />
          <Button testID="quiz-back-to-topic-button" label={isMock ? "Back" : "Back to topic"} variant="secondary" onPress={() => router.back()} />
        </ScrollView>
      </View>
    );
  }

  const correct = submitted && !!q && selected === q.answer;

  if (pending) {
    const answered = pending.index + (pending.submitted ? 1 : 0);
    return (
      <View style={styles.root} testID="quiz-resume-prompt">
        <StackHeader title={title} subtitle={subtitle} />
        <View style={styles.content}>
          <Animated.View entering={FadeInDown} style={styles.resumeCard}>
            <Ionicons name="bookmark" size={36} color={accent} />
            <Text style={styles.question}>Continue where you left off?</Text>
            <Text style={styles.explain} testID="quiz-resume-info">
              You answered {answered} of {pending.questions.length} questions · score {pending.score}/{answered}
            </Text>
            <Button testID="quiz-resume-continue" label={`Continue from question ${Math.min(pending.index + 1, pending.questions.length)}`} icon="play" onPress={continueSession} />
            <Button testID="quiz-resume-restart" label="Start from the beginning" icon="refresh" variant="ghost" onPress={startOver} />
          </Animated.View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root} testID="quiz-screen">
      <StackHeader title={title} subtitle={subtitle} />
      <View style={styles.progressRow}>
        <View style={{ flex: 1 }}>
          <ProgressBar value={((index + (submitted ? 1 : 0)) / total) * 100} color={accent} />
        </View>
        <Text style={styles.counter} testID="quiz-counter">
          {index + 1}/{total}
        </Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: spacing.xl }]}>
        {q.image ? (
          <PressableScale testID="quiz-image-zoom-button" onPress={() => setZoom(true)}>
            <Image source={slides[q.image]} style={[styles.qImage, config.mode === "label" && styles.qDiagram]} contentFit="contain" testID="quiz-question-image" />
            <View style={styles.zoomHint}>
              <Ionicons name="expand" size={14} color="#FFFFFF" />
              <Text style={styles.zoomText}>Tap to enlarge</Text>
            </View>
          </PressableScale>
        ) : null}
        {q.image ? <SlideViewer images={[{ key: q.image, caption: config.mode === "label" ? q.q : "" }]} index={zoom ? 0 : null} zoomable={config.mode === "label"} onClose={() => setZoom(false)} /> : null}
        {q.source === "textbook" ? <Text style={styles.sourceTag} testID="quiz-source-textbook">Textbook review question</Text> : null}
        <Animated.Text key={q.id} entering={FadeInDown} style={styles.question} testID="quiz-question-text">
          {q.q}
        </Animated.Text>
        {q.options.map((opt, i) => {
          const isSel = selected === i;
          const isAns = i === q.answer;
          let bg = colors.surfaceSecondary;
          let border = colors.border;
          let icon: "checkmark-circle" | "close-circle" | null = null;
          if (submitted && isAns) {
            bg = colors.success + "26";
            border = colors.success;
            icon = "checkmark-circle";
          } else if (submitted && isSel) {
            bg = colors.error + "22";
            border = colors.error;
            icon = "close-circle";
          } else if (isSel) {
            bg = colors.brandTertiary;
            border = colors.brandPrimary;
          }
          return (
            <PressableScale key={i} testID={`quiz-option-${i}`} disabled={submitted} onPress={() => setSelected(i)} style={[styles.option, { backgroundColor: bg, borderColor: border }]}>
              <View style={[styles.letter, { borderColor: border }]}>
                <Text style={styles.letterText}>{String.fromCharCode(65 + i)}</Text>
              </View>
              <View style={{ flex: 1, gap: spacing.xs }}>
                <Text style={styles.optionText}>{opt}</Text>
                {submitted && q.optionExplanations?.[i] ? (
                  <Text style={styles.optionWhy} testID={`quiz-option-why-${i}`}>
                    {isAns ? "Why it's correct: " : "Why it's wrong: "}
                    {q.optionExplanations[i]}
                  </Text>
                ) : null}
              </View>
              {icon ? <Ionicons name={icon} size={24} color={icon === "checkmark-circle" ? colors.success : colors.error} /> : null}
            </PressableScale>
          );
        })}
        {submitted ? (
          <Animated.View entering={FadeInDown} style={[styles.explainCard, { borderColor: correct ? colors.success : colors.error }]} testID="quiz-explanation">
            <Text style={[styles.verdict, { color: correct ? colors.success : colors.error }]}>{correct ? "Correct!" : "Not quite"}</Text>
            <Text style={styles.explain}>{q.explanation}</Text>
          </Animated.View>
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {submitted ? (
          <Button testID="quiz-next-button" label={index + 1 >= total ? "See results" : "Next question"} icon="arrow-forward" onPress={next} />
        ) : (
          <Button testID="quiz-submit-button" label="Submit" disabled={selected === null} onPress={submit} />
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  progressRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  counter: { fontFamily: fonts.display, fontSize: 16, fontWeight: "500", color: c.onSurface },
  content: { padding: spacing.lg, gap: spacing.md },
  resumeCard: { gap: spacing.md, alignItems: "stretch", padding: spacing.xl, borderRadius: radius.lg, backgroundColor: c.surfaceSecondary, borderWidth: 1, borderColor: c.border },
  qImage: { width: "100%", height: 220, borderRadius: radius.md, backgroundColor: "#000000" },
  qDiagram: { height: 300, backgroundColor: "#FFFFFF" },
  zoomHint: { position: "absolute", right: spacing.sm, bottom: spacing.sm, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  zoomText: { fontFamily: fonts.text, fontSize: 12, color: "#FFFFFF" },
  sourceTag: { fontFamily: fonts.text, fontSize: 12, fontWeight: "700", color: c.muted, textTransform: "uppercase", letterSpacing: 1 },
  optionWhy: { fontFamily: fonts.text, fontSize: 13, lineHeight: 18, color: c.onSurfaceTertiary },
  question: { fontFamily: fonts.display, fontSize: 22, fontWeight: "500", color: c.onSurface, lineHeight: 30, marginBottom: spacing.sm },
  option: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 60, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 2 },
  letter: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  letterText: { fontFamily: fonts.display, fontSize: 14, fontWeight: "500", color: c.onSurface },
  optionText: { flex: 1, fontFamily: fonts.text, fontSize: 16, color: c.onSurface, lineHeight: 22 },
  explainCard: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, borderLeftWidth: 6 },
  verdict: { fontFamily: fonts.display, fontSize: 18, fontWeight: "500" },
  explain: { fontFamily: fonts.text, fontSize: 15, lineHeight: 22, color: c.onSurfaceSecondary },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.divider },
  resultCard: { borderRadius: radius.lg, padding: spacing.xl, alignItems: "center", gap: spacing.sm },
  resultScore: { fontFamily: fonts.display, fontSize: 48, fontWeight: "500", color: c.onSuccess },
  resultText: { fontFamily: fonts.text, fontSize: 16, color: c.onSuccess, textAlign: "center" },
  h2: { fontFamily: fonts.display, fontSize: 20, fontWeight: "500", color: c.onSurface, marginTop: spacing.sm },
  missed: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  missedQ: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: c.onSurface },
  missedA: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700" },
}));
