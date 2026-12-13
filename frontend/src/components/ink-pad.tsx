import { type ComponentRef, useMemo, useRef, useState } from "react";
import { type GestureResponderEvent, PanResponder, Pressable, Text, View } from "react-native";
import Svg, { Line, Path } from "react-native-svg";

import { Ionicons, PressableScale } from "@/src/components/ui";
import { INK_DEFAULT_H, INK_W, type InkNote, useMyNotes } from "@/src/store/my-notes";
import type { Stroke } from "@/src/store/sketches";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { eraseAt, INKS, ring, toPath } from "@/src/utils/ink";

// Lined paper stays white in both themes so ink colours always read the same.
const PAPER = "#FFFFFF";
const RULE = "#DCE6F2";
const ERASER = 26;
const LINE_GAP = 56;
const PEN_SIZES = [
  { w: 2, label: "Thin" },
  { w: 3.5, label: "Medium" },
  { w: 6, label: "Thick" },
];
// Translucent markers: drawn under the ink so writing stays readable.
export const HIGHLIGHTS = [
  { c: "rgba(255, 214, 0, 0.4)", label: "Yellow" },
  { c: "rgba(255, 105, 180, 0.35)", label: "Pink" },
  { c: "rgba(60, 200, 110, 0.35)", label: "Green" },
  { c: "rgba(70, 150, 255, 0.35)", label: "Blue" },
];
const HIGHLIGHT_W = 22;
const isHighlight = (s: Stroke) => s.color.startsWith("rgba(");

type Mode = "pen" | "highlight" | "erase";
type Touch = GestureResponderEvent;

// Handwriting pad for one notes section (tablets): write with a stylus or finger beside the material.
export function InkPad({ sectionId, onDrawing }: { sectionId: string; onDrawing: (drawing: boolean) => void }) {
  const { ink, setInk, inkPrefs, setInkPrefs } = useMyNotes();
  const { colors } = useTheme();
  const styles = useStyles();
  const note: InkNote = ink[sectionId] ?? { strokes: [], h: INK_DEFAULT_H };
  const [color, setColor] = useState(INKS[0]);
  const [mode, setMode] = useState<Mode>("pen");
  const [hl, setHl] = useState(HIGHLIGHTS[0].c);
  // Highlighter switched off on the notes toolbar while it was the active tool: go back to the pen.
  if (mode === "highlight" && !inkPrefs.highlighter) setMode("pen");
  const [live, setLive] = useState<Stroke | null>(null);
  const [width, setWidth] = useState(0);

  const box = useRef({ x: 0, y: 0, scale: 1 });
  const padRef = useRef<ComponentRef<typeof View>>(null);
  const pts = useRef<number[][]>([]);
  const touchId = useRef<number | undefined>(undefined);
  const lastPointer = useRef<string | undefined>(undefined); // "pen" | "touch" | "mouse" from the pointer event
  const brush = mode === "highlight" && inkPrefs.highlighter ? { color: hl, width: HIGHLIGHT_W } : { color, width: inkPrefs.size };
  const state = useRef({ note, brush, mode, stylusOnly: inkPrefs.stylusOnly });
  state.current = { note, brush, mode, stylusOnly: inkPrefs.stylusOnly };
  const history = useRef<Stroke[][]>([]);
  const work = useRef<Stroke[]>(note.strokes); // strokes while erasing (saved on pen-up)

  // Stylus only: fingers and resting palms are ignored (and can scroll the page). A pen or mouse still writes.
  const accepts = () => !state.current.stylusOnly || lastPointer.current !== "touch";

  // The pad's screen offset is fixed at pen-down (the page can't scroll while drawing), then moves use
  // pageX/pageY of the same touch — Android tablets report jumpy locationX/Y, and a palm adds extra touches.
  const start = (e: Touch) => {
    const n = e.nativeEvent;
    touchId.current = n.identifier;
    box.current = { ...box.current, x: n.pageX - n.locationX, y: n.pageY - n.locationY };
  };
  const point = (e: Touch) => {
    const n = e.nativeEvent.touches?.find((t) => t.identifier === touchId.current) ?? e.nativeEvent;
    const { x, y, scale: s } = box.current;
    return [Math.round((n.pageX - x) / s), Math.round((n.pageY - y) / s)];
  };
  const save = (strokes: Stroke[]) => setInk(sectionId, { ...state.current.note, strokes });

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: accepts,
        onStartShouldSetPanResponderCapture: accepts,
        onMoveShouldSetPanResponder: accepts,
        onMoveShouldSetPanResponderCapture: accepts,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (e) => {
          onDrawing(true);
          start(e);
          history.current = [...history.current.slice(-49), state.current.note.strokes];
          work.current = state.current.note.strokes;
          const p = point(e);
          if (state.current.mode === "erase") {
            work.current = eraseAt(work.current, p[0], p[1], ERASER);
            setLive({ d: ring(p[0], p[1], ERASER), color: "#9AA0A6", width: 2 });
            return;
          }
          pts.current = [p];
          setLive({ d: toPath(pts.current), ...state.current.brush });
        },
        onPanResponderMove: (e) => {
          const p = point(e);
          if (state.current.mode === "erase") {
            work.current = eraseAt(work.current, p[0], p[1], ERASER);
            setLive({ d: ring(p[0], p[1], ERASER), color: "#9AA0A6", width: 2 });
            return;
          }
          pts.current.push(p);
          setLive({ d: toPath(pts.current), ...state.current.brush });
        },
        onPanResponderRelease: () => finish(),
        onPanResponderTerminate: () => finish(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers read the latest values through refs
    [],
  );

  function finish() {
    onDrawing(false);
    setLive(null);
    if (state.current.mode === "erase") {
      if (work.current !== state.current.note.strokes) save(work.current);
      else history.current.pop();
      return;
    }
    if (pts.current.length) save([...state.current.note.strokes, { d: toPath(pts.current), ...state.current.brush }]);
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

  const shown = mode === "erase" && live ? work.current : note.strokes;
  const scale = width / INK_W;
  const pen = (c: string) => {
    setColor(c);
    setMode("pen");
  };

  return (
    <View style={styles.wrap} testID={`ink-pad-${sectionId}`}>
      <View style={styles.tools}>
        <Ionicons name="pencil" size={16} color={colors.muted} />
        <Text style={styles.label} numberOfLines={1}>Handwritten</Text>
        {inkPrefs.stylusOnly ? (
          <View style={styles.badge} testID={`ink-stylus-badge-${sectionId}`}>
            <Ionicons name="hand-left" size={12} color={colors.onBrandPrimary} />
            <Text style={[styles.badgeText, { color: colors.onBrandPrimary }]}>Stylus only</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.tools}>
        {INKS.slice(0, 3).map((c) => (
          <Pressable key={c} testID={`ink-color-${sectionId}-${c.slice(1)}`} hitSlop={8} onPress={() => pen(c)} style={[styles.swatch, { backgroundColor: c }, color === c && mode === "pen" && styles.swatchOn]} accessibilityLabel={`Ink colour ${c}`} />
        ))}
        <View style={styles.divider} />
        {PEN_SIZES.map((s) => {
          const on = mode === "pen" && inkPrefs.size === s.w;
          return (
            <Pressable
              key={s.w}
              testID={`ink-size-${sectionId}-${s.label.toLowerCase()}`}
              onPress={() => {
                setInkPrefs({ size: s.w });
                setMode("pen");
              }}
              accessibilityLabel={`${s.label} pen`}
              accessibilityState={{ selected: on }}
              style={[styles.tool, on && { backgroundColor: colors.brandPrimary }]}
            >
              <View style={{ width: 18, height: s.w * 2, borderRadius: s.w, backgroundColor: on ? colors.onBrandPrimary : colors.onSurface }} />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.tools}>
        {inkPrefs.highlighter ? (
          <>
            <Ionicons name="brush-outline" size={18} color={colors.muted} />
            {HIGHLIGHTS.map((h) => {
              const on = mode === "highlight" && hl === h.c;
              return (
                <Pressable
                  key={h.label}
                  hitSlop={7}
                  testID={`ink-highlighter-${sectionId}-${h.label.toLowerCase()}`}
                  onPress={() => {
                    if (on) return setMode("pen");
                    setHl(h.c);
                    setMode("highlight");
                  }}
                  accessibilityLabel={`${h.label} highlighter`}
                  accessibilityState={{ selected: on }}
                  style={[styles.marker, { backgroundColor: h.c }, on && styles.swatchOn]}
                />
              );
            })}
            <View style={styles.divider} />
          </>
        ) : null}
        <PressableScale testID={`ink-eraser-${sectionId}`} onPress={() => setMode((m) => (m === "erase" ? "pen" : "erase"))} style={[styles.tool, mode === "erase" && { backgroundColor: colors.brandPrimary }]}>
          <Ionicons name="bandage-outline" size={18} color={mode === "erase" ? colors.onBrandPrimary : colors.onSurface} />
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
        onPointerDown={(e) => {
          lastPointer.current = e.nativeEvent.pointerType;
        }}
        style={[styles.paper, { height: width ? note.h * scale : 400 }]}
        testID={`ink-canvas-${sectionId}`}
        {...responder.panHandlers}
      >
        {width ? <InkView strokes={shown} h={note.h} live={live} /> : null}
      </View>
      <PressableScale testID={`ink-more-space-${sectionId}`} onPress={moreSpace} style={styles.more}>
        <Ionicons name="add" size={18} color={colors.brandPrimary} />
        <Text style={[styles.moreText, { color: colors.brandPrimary }]}>More space</Text>
      </PressableScale>
    </View>
  );
}

// Read-only drawing of a handwritten page (also used by the pad while writing). Fills its parent's width.
export function InkView({ strokes, h, live }: { strokes: Stroke[]; h: number; live?: Stroke | null }) {
  const rules = Array.from({ length: Math.floor(h / LINE_GAP) }, (_, i) => (i + 1) * LINE_GAP);
  const layered = [...strokes.filter(isHighlight), ...strokes.filter((s) => !isHighlight(s))];
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${INK_W} ${h}`} pointerEvents="none">
      {rules.map((y) => (
        <Line key={y} x1={0} y1={y} x2={INK_W} y2={y} stroke={RULE} strokeWidth={1.5} />
      ))}
      {layered.map((s, i) => (
        <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
      {live ? <Path d={live.d} stroke={live.color} strokeWidth={live.width} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
    </Svg>
  );
}
export const INK_PAPER = PAPER;

const useStyles = makeStyles((c) => ({
  wrap: { gap: spacing.sm },
  tools: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  label: { flexShrink: 1, fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.muted },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: c.brandPrimary },
  badgeText: { fontFamily: fonts.text, fontSize: 11, fontWeight: "700" },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: "transparent" },
  swatchOn: { borderColor: c.onSurface, transform: [{ scale: 1.15 }] },
  divider: { width: 1, height: 28, backgroundColor: c.border },
  tool: { width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceTertiary },
  marker: { width: 30, height: 30, borderRadius: radius.sm, borderWidth: 2, borderColor: "transparent" },
  paper: { width: "100%", backgroundColor: PAPER, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: "hidden", userSelect: "none", touchAction: "none" },
  more: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, minHeight: 44, borderRadius: radius.pill, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.brandPrimary },
  moreText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "600" },
}));
