import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Ionicons, StackHeader } from "@/src/components/ui";
import { getTopic } from "@/src/data";
import { cheatsheets } from "@/src/data/cheatsheets";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

// Simplified pathology sheet: one compact card per pathology (looks like / clue / remember), grouped by organ.
export default function CheatSheetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const topic = getTopic(id);
  const items = cheatsheets[id] ?? [];
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const shown = items.filter((i) => !query || `${i.name} ${i.findings} ${i.clue} ${i.pearl}`.toLowerCase().includes(query));
  const groups = Array.from(new Set(shown.map((i) => i.group)));
  const accent = topic ? colors[topic.colorKey] : colors.brandPrimary;

  return (
    <View style={styles.root} testID="cheatsheet-screen">
      <StackHeader title="Pathology cheat sheet" subtitle={topic?.title} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]} keyboardShouldPersistTaps="handled">
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput testID="cheatsheet-search" value={q} onChangeText={setQ} placeholder="Find a pathology or finding" placeholderTextColor={colors.muted} style={styles.input} />
        </View>
        <View style={styles.legend}>
          <Legend icon="scan" label="Looks like" color={accent} />
          <Legend icon="person" label="Clue" color={colors.brandSecondary} />
          <Legend icon="star" label="Remember" color={colors.warning} />
        </View>
        {!shown.length ? <Text style={styles.empty}>No pathology matches “{q}”.</Text> : null}
        {groups.map((g) => (
          <View key={g} style={styles.group}>
            <Text style={[styles.groupTitle, { color: accent }]}>{g}</Text>
            {shown
              .filter((i) => i.group === g)
              .map((i) => (
                <View key={i.name} style={[styles.card, { borderLeftColor: accent }]} testID={`cheat-${i.name}`}>
                  <Text style={styles.name}>{i.name}</Text>
                  <Row icon="scan" color={accent} text={i.findings} />
                  <Row icon="person" color={colors.brandSecondary} text={i.clue} />
                  <Row icon="star" color={colors.warning} text={i.pearl} bold />
                </View>
              ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function Row({ icon, color, text, bold }: { icon: "scan" | "person" | "star"; color: string; text: string; bold?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={15} color={color} style={{ marginTop: 2 }} />
      <Text style={[styles.rowText, bold && { fontWeight: "700" }]}>{text}</Text>
    </View>
  );
}

function Legend({ icon, label, color }: { icon: "scan" | "person" | "star"; label: string; color: string }) {
  const styles = useStyles();
  return (
    <View style={styles.legendItem}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  content: { padding: spacing.lg, gap: spacing.lg, width: "100%", maxWidth: 820, alignSelf: "center" },
  search: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: c.surfaceSecondary },
  input: { flex: 1, fontFamily: fonts.text, fontSize: 15, color: c.onSurface, paddingVertical: spacing.sm },
  legend: { flexDirection: "row", gap: spacing.lg, flexWrap: "wrap" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendText: { fontFamily: fonts.text, fontSize: 13, color: c.muted },
  group: { gap: spacing.sm },
  groupTitle: { fontFamily: fonts.display, fontSize: 19 },
  card: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, gap: 6, borderLeftWidth: 4 },
  name: { fontFamily: fonts.text, fontSize: 16, fontWeight: "700", color: c.onSurface },
  row: { flexDirection: "row", gap: spacing.sm },
  rowText: { flex: 1, fontFamily: fonts.text, fontSize: 14, lineHeight: 20, color: c.onSurfaceSecondary },
  empty: { fontFamily: fonts.text, fontSize: 14, color: c.muted, textAlign: "center" },
}));
