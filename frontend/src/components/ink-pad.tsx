import { type ComponentRef, useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, Text, View } from "react-native";
import Svg, { Line, Path } from "react-native-svg";

import { Ionicons, PressableScale } from "@/src/components/ui";
import { INK_DEFAULT_H, INK_W, type InkNote, useMyNotes } from "@/src/store/my-notes";
import type { Stroke } from "@/src/store/sketches";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { eraseAt, INKS, ring, toPath } from "@/src/utils/ink";

// Lined paper stays white in both themes so ink colours always read the same.
const PAPER = "#FFFFFF";
const RULE = "#DCE6F2";
const PEN = 3;
const ERASER = 26;
const LINE_GAP = 56;

// Handwriting pad for one notes section (tablets): write with a stylus or finger beside the material.
export function InkPad({ sectionId, onDrawing }: { sectionId: string; onDrawing: (drawing: boolean) => void }) {
  const { ink, setInk } = useMyNotes();
  const { colors } = useTheme();
  const styles = useStyles();
  const note: InkNote = ink[sectionId] ?? { strokes: [], h: INK_DEFAULT_H };
  const [color, setColor] = useState(INKS[0]);
  const [erasing, setErasing] = useState(false);
  const [live, setLive] = useState<Stroke | null>(null);
  const [width, setWidth] = useState(0);

  const box = useRef({ x: 0, y: 0, scale: 1 });
  const padRef = useRef<ComponentRef<typeof View>>(null);
  const pts = useRef<number[][]>([]);
  const state = useRef({ note, color, erasing });
  state.current = { note, color, erasing };
  const history = useRef<Stroke[][]>([]);
  const work = useRef<Stroke[]>(note.strokes); // strokes while erasing (saved on pen-up)

  // Touch position inside the pad. The pad's screen offset is fixed at pen-down (the page can't scroll while
  // drawing), then moves use pageX/pageY — Android tablets report jumpy locationX/Y during a move.
  type Touch = { nativeEvent: { locationX: number; locationY: number; pageX: number; pageY: number } };
  const start = (e: Touch) => {
    const n = e.nativeEvent;
    box.current = { ...box.current, x: n.pageX - n.locationX, y: n.pageY - n.locationY };
  };
  const point = (e: Touch) => {
    const { x, y, scale: s } = box.current;
    return [Math.round((e.nativeEvent.pageX - x) / s), Math.round((e.nativeEvent.pageY - y) / s)];
  };
  const save = (strokes: Stroke[]) => setInk(sectionId, { ...state.current.note, strokes });

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (e) => {
          onDrawing(true);
          start(e);
          history.current = [...history.current.slice(-49), state.current.note.strokes];
          work.current = state.current.note.strokes;
          const p = point(e);
          if (state.current.erasing) {
            work.current = eraseAt(work.current, p[0], p[1], ERASER);
            setLive({ d: ring(p[0], p[1], ERASER), color: "#9AA0A6", width: 2 });
            return;
          }
          pts.current = [p];
          setLive({ d: toPath(pts.current), color: state.current.color, width: PEN });
        },
        onPanResponderMove: (e) => {
          const p = point(e);
          if (state.current.erasing) {
            work.current = eraseAt(work.current, p[0], p[1], ERASER);
            setLive({ d: ring(p[0], p[1], ERASER), color: "#9AA0A6", width: 2 });
            return;
          }
          pts.current.push(p);
          setLive({ d: toPath(pts.current), color: state.current.color, width: PEN });
        },
        onPanResponderRelease: () => finish(),
        onPanResponderTerminate: () => finish(),
      }),
    [],
  );

  function finish() {
    onDrawing(false);
    setLive(null);
    if (state.current.erasing) {
      if (work.current !== state.current.note.strokes) save(work.current);
      else history.current.pop();
      return;
    }
    if (pts.current.length) save([...state.current.note.strokes, { d: toPath(pts.current), color: state.current.color, width: PEN }]);
    pts.current = [];
  }

  const undo = () => {
    const prev = history.current.pop();
    if (prev) save(prev);
  };
  const clear = () => {
    history.current = [...history.current, note.strokes];
    save([]);
  };
  const moreSpace = () => setInk(sectionId, { ...note, h: note.h + 400 });

  const shown = erasing && live ? work.current : note.strokes;
  const scale = width / INK_W;
  const rules = Array.from({ length: Math.floor(note.h / LINE_GAP) }, (_, i) => (i + 1) * LINE_GAP);

  return (
    <View style={styles.wrap} testID={`ink-pad-${sectionId}`}>
      <View style={styles.tools}>
        <Ionicons name="pencil" size={16} color={colors.muted} />
        <Text style={styles.label} numberOfLines={1}>Handwritten</Text>
        <View style={{ flex: 1 }} />
        {INKS.slice(0, 3).map((c) => (
          <Pressable key={c} testID={`ink-color-${sectionId}-${c.slice(1)}`} hitSlop={8} onPress={() => { setColor(c); setErasing(false); }} style={[styles.swatch, { backgroundColor: c }, color === c && !erasing && styles.swatchOn]} accessibilityLabel={`Ink colour ${c}`} />
        ))}
        <PressableScale testID={`ink-eraser-${sectionId}`} onPress={() => setErasing((v) => !v)} style={[styles.tool, erasing && { backgroundColor: colors.brandPrimary }]}>
          <Ionicons name="bandage-outline" size={18} color={erasing ? colors.onBrandPrimary : colors.onSurface} />
        </PressableScale>
        <PressableScale testID={`ink-undo-${sectionId}`} disabled={!history.current.length} onPress={undo} style={[styles.tool, !history.current.length && { opacity: 0.4 }]}>
          <Ionicons name="arrow-undo" size={18} color={colors.onSurface} />
        </PressableScale>
        <PressableScale testID={`ink-clear-${sectionId}`} disabled={!note.strokes.length} onPress={clear} style={[styles.tool, !note.strokes.length && { opacity: 0.4 }]}>
          <Ionicons name="trash-bin-outline" size={18} color={colors.onSurface} />
        </PressableScale>
      </View>
      <View
        ref={padRef}
        onLayout={(e) => {
          setWidth(e.nativeEvent.layout.width);
          box.current = { ...box.current, scale: e.nativeEvent.layout.width / INK_W };
        }}
        style={[styles.paper, { height: width ? note.h * scale : 400 }]}
        testID={`ink-canvas-${sectionId}`}
        {...responder.panHandlers}
      >
        {width ? (
          <Svg width="100%" height="100%" viewBox={`0 0 ${INK_W} ${note.h}`} pointerEvents="none">
            {rules.map((y) => (
              <Line key={y} x1={0} y1={y} x2={INK_W} y2={y} stroke={RULE} strokeWidth={1.5} />
            ))}
            {shown.map((s, i) => (
              <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ))}
            {live ? <Path d={live.d} stroke={live.color} strokeWidth={live.width} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
          </Svg>
        ) : null}
      </View>
      <PressableScale testID={`ink-more-space-${sectionId}`} onPress={moreSpace} style={styles.more}>
        <Ionicons name="add" size={18} color={colors.brandPrimary} />
        <Text style={[styles.moreText, { color: colors.brandPrimary }]}>More space</Text>
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { gap: spacing.sm },
  tools: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  label: { flexShrink: 1, fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.muted },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: "transparent" },
  swatchOn: { borderColor: c.onSurface, transform: [{ scale: 1.15 }] },
  tool: { width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceTertiary },
  paper: { width: "100%", backgroundColor: PAPER, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: "hidden", userSelect: "none", touchAction: "none" },
  more: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, minHeight: 44, borderRadius: radius.pill, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.brandPrimary },
  moreText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "600" },
}));
