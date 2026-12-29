import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { align, canAlign, canDistribute, distribute, reorder } from "./arrange";
import { Button } from "./Button";
import { flipSelected } from "./flip";
import { canGroup, canUngroup, groupSelected, ungroupSelected } from "./groups";
import { useUI } from "./theme";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

type Elements = readonly NonDeletedExcalidrawElement[];

type Action = { label: string; run: () => NonDeletedExcalidrawElement[] };

/**
 * The selection's arrange commands (layers, flip, group, align, distribute), in a sheet at
 * the bottom of the screen: the website's buttons, 48 dp each.
 */
export const ArrangeSheet = ({
  elements,
  selectedIds,
  editingGroupId,
  zoom,
  onTransform,
  onClose,
}: {
  /** those shown, bottom to top */
  elements: Elements;
  selectedIds: ReadonlySet<string>;
  editingGroupId: string | null;
  /** of the page, for binding arrows */
  zoom: number;
  /** saves what an action changed, in one step */
  onTransform: (changed: NonDeletedExcalidrawElement[]) => void;
  onClose: () => void;
}) => {
  const ui = useUI();
  const ids = selectedIds;
  const group = editingGroupId;
  const sections: [string, Action[]][] = [
    [
      "Layers",
      [
        {
          label: "To back",
          run: () => reorder(elements, ids, "toBack", group),
        },
        {
          label: "Backward",
          run: () => reorder(elements, ids, "backward", group),
        },
        {
          label: "Forward",
          run: () => reorder(elements, ids, "forward", group),
        },
        {
          label: "To front",
          run: () => reorder(elements, ids, "toFront", group),
        },
      ],
    ],
  ];
  sections.push([
    "Flip",
    [
      {
        label: "Horizontal",
        run: () => flipSelected(elements, ids, "horizontal", zoom),
      },
      {
        label: "Vertical",
        run: () => flipSelected(elements, ids, "vertical", zoom),
      },
    ],
  ]);
  const grouping: Action[] = [];
  if (canGroup(elements, ids, group)) {
    grouping.push({
      label: "Group",
      run: () => groupSelected(elements, ids, group),
    });
  }
  if (canUngroup(elements, ids, group)) {
    grouping.push({
      label: "Ungroup",
      run: () => ungroupSelected(elements, ids, group),
    });
  }
  if (grouping.length) {
    sections.push(["Group", grouping]);
  }
  if (canAlign(elements, ids, group)) {
    const to = (position: "start" | "center" | "end", axis: "x" | "y") => () =>
      align(elements, ids, { position, axis }, group);
    sections.push([
      "Align",
      [
        { label: "Left", run: to("start", "x") },
        { label: "Centre", run: to("center", "x") },
        { label: "Right", run: to("end", "x") },
        { label: "Top", run: to("start", "y") },
        { label: "Middle", run: to("center", "y") },
        { label: "Bottom", run: to("end", "y") },
      ],
    ]);
  }
  if (canDistribute(elements, ids, group)) {
    const along = (axis: "x" | "y") => () =>
      distribute(elements, ids, { space: "between", axis }, group);
    sections.push([
      "Distribute",
      [
        { label: "Across", run: along("x") },
        { label: "Down", run: along("y") },
      ],
    ]);
  }
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View style={[styles.sheet, { backgroundColor: ui.bar }]}>
        {sections.map(([title, actions]) => (
          <View key={title} style={styles.section}>
            <Text style={[styles.title, { color: ui.text }]}>{title}</Text>
            <View style={styles.row} accessibilityLabel={title}>
              {actions.map(({ label, run }) => (
                <Button
                  key={label}
                  label={`${title}: ${label}`}
                  onPress={() => onTransform(run())}
                >
                  <Text style={{ color: ui.text, fontSize: 16 }}>{label}</Text>
                </Button>
              ))}
            </View>
          </View>
        ))}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#00000040" },
  sheet: {
    padding: 16,
    gap: 12,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  section: { gap: 4 },
  title: { fontSize: 16, fontWeight: "600" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
