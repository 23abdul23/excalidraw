import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { getMemory } from "../modules/pen";

import { Button } from "./Button";
import { reportError } from "./errors";

import type { PenStats, PenViewRef } from "../modules/pen";
import type { RefObject } from "react";

const BLOCK_COUNT = 5;

/** Blocks JavaScript five times, so that there is time to pick up the pen. */
const blockJavaScript = () => {
  for (let i = 1; i <= BLOCK_COUNT; i++) {
    setTimeout(() => {
      const end = performance.now() + 500;
      while (performance.now() < end) {
        // busy on purpose
      }
    }, i * 1500);
  }
};

type Props = {
  penRef: RefObject<PenViewRef | null>;
  /** what has arrived from the pen */
  getReceived: () => { strokes: number; points: number; onPage: number };
  hasPressure: boolean;
  onTogglePressure: () => void;
  onClear: () => void;
  onGenerate: () => void;
  onReset: () => void;
};

/** Only there while open, so that it can't disturb a measurement. */
export const TestPanel = ({
  penRef,
  getReceived,
  hasPressure,
  onTogglePressure,
  onClear,
  onGenerate,
  onReset,
}: Props) => {
  const [stats, setStats] = useState<PenStats | null>(null);
  const [memory, setMemory] = useState({ total: 0, graphics: 0 });

  useEffect(() => {
    let isActive = true;
    const refresh = async () => {
      const [newStats, newMemory] = await Promise.all([
        penRef.current?.stats(),
        getMemory(),
      ]);
      if (isActive) {
        setStats(newStats ?? null);
        setMemory(newMemory);
      }
    };
    refresh().catch(reportError);
    const timer = setInterval(() => refresh().catch(reportError), 1000);
    return () => {
      isActive = false;
      clearInterval(timer);
    };
  }, [penRef]);

  const received = getReceived();
  const frames = (stats?.framesDrawn ?? 0) + (stats?.framesMissed ?? 0);
  const rows = stats && [
    ["Points: pen / app", `${stats.points} / ${received.points}`],
    ["Strokes: pen / app", `${stats.strokes} / ${received.strokes}`],
    ["Canceled by Android", stats.canceled],
    ["Strokes on the page", received.onPage],
    [
      "Frames on time (flings)",
      frames
        ? `${((100 * stats.framesDrawn) / frames).toFixed(1)}% of ${frames}`
        : "fling the page",
    ],
    ["Longest frame", `${stats.worstGapMs.toFixed(1)} ms`],
    ["Screen", `${stats.refreshRate.toFixed(0)} Hz`],
    ["Memory / of it graphics", `${memory.total} / ${memory.graphics} MB`],
  ];

  return (
    <View style={styles.panel}>
      {rows?.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <Text style={styles.text}>{label}</Text>
          <Text style={styles.text}>{value}</Text>
        </View>
      ))}
      <Button
        label={`Block JavaScript: ${BLOCK_COUNT} x 500 ms`}
        onPress={blockJavaScript}
      />
      <Button
        label={`Pen: ${hasPressure ? "pressure" : "constant width"}`}
        onPress={onTogglePressure}
      />
      <Button label="Reset counters" onPress={onReset} />
      <Button label="Remove the added strokes" onPress={onClear} />
      <Button label="Add 2,000 strokes (not saved)" onPress={onGenerate} />
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    position: "absolute",
    top: 8,
    right: 16,
    width: 320,
    padding: 12,
    gap: 6,
    borderRadius: 8,
    backgroundColor: "#ffffffee",
    borderWidth: 1,
    borderColor: "#ced4da",
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  text: { fontSize: 14, color: "#1e1e1e" },
});
