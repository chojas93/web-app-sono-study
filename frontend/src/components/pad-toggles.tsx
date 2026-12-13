import { ScrollView, Text, View } from "react-native";

import { Ionicons, PressableScale } from "@/src/components/ui";
import { type InkPrefs, useMyNotes } from "@/src/store/my-notes";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Key = "padOn" | "stylusOnly" | "highlighter";
const TOGGLES: { key: Key; label: string; icon: string; iconOn: string }[] = [
  { key: "padOn", label: "Handwriting pad", icon: "create-outline", iconOn: "create" },
  { key: "stylusOnly", label: "Stylus only", icon: "hand-left-outline", iconOn: "hand-left" },
  { key: "highlighter", label: "Highlighter", icon: "brush-outline", iconOn: "brush" },
];

// Tablet notes toolbar: on/off switches for the handwriting pad and its stylus-only and highlighter tools.
export function PadToggles() {
  const { inkPrefs, setInkPrefs } = useMyNotes();
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row} testID="pad-toggles">
      {TOGGLES.map((t) => {
        const on = inkPrefs[t.key];
        // Stylus only and highlighter only matter while the pad is showing.
        const off = t.key !== "padOn" && !inkPrefs.padOn;
        return (
          <PressableScale
            key={t.key}
            testID={`pad-toggle-${t.key}`}
            disabled={off}
            onPress={() => setInkPrefs({ [t.key]: !on } as Partial<InkPrefs>)}
            style={[styles.chip, on && { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary }, off && { opacity: 0.4 }]}
          >
            <Ionicons name={(on ? t.iconOn : t.icon) as "create"} size={16} color={on ? colors.onBrandPrimary : colors.onSurface} />
            <Text style={[styles.text, { color: on ? colors.onBrandPrimary : colors.onSurface }]}>{t.label}</Text>
            <View style={[styles.state, { backgroundColor: on ? colors.onBrandPrimary : colors.border }]}>
              <Text style={[styles.stateText, { color: on ? colors.brandPrimary : colors.onSurface }]}>{on ? "On" : "Off"}</Text>
            </View>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles((c) => ({
  bar: { flexGrow: 0, flexShrink: 0 },
  row: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44, paddingLeft: spacing.md, paddingRight: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary },
  text: { fontFamily: fonts.text, fontSize: 14, fontWeight: "600" },
  state: { minWidth: 36, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, alignItems: "center" },
  stateText: { fontFamily: fonts.text, fontSize: 12, fontWeight: "700" },
}));
