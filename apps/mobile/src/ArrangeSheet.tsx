import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { align, canAlign, canDistribute, distribute, reorder } from "./arrange";
import {
  ARROW_TYPES,
  ARROWHEADS,
  getSelectedArrowheads,
  getSelectedArrowType,
  setArrowhead,
  setArrowType,
  swapArrowheads,
} from "./arrowStyle";
import { Button } from "./Button";
import { flipSelected } from "./flip";
import { canGroup, canUngroup, groupSelected, ungroupSelected } from "./groups";
import { useUI } from "./theme";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

type Elements = readonly NonDeletedExcalidrawElement[];

type Action = {
  label: string;
  run: () => NonDeletedExcalidrawElement[];
  isSelected?: boolean;
};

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
  // R02, R03: of the selected lines and arrows
  const selected = elements.filter(({ id }) => ids.has(id));
  const arrowType = getSelectedArrowType(selected);
  if (selected.some(({ type }) => type === "arrow")) {
    sections.push([
      "Arrow type",
      ARROW_TYPES.map(([type, label]) => ({
        label,
        isSelected: type === arrowType,
        run: () => setArrowType(elements, ids, type, zoom),
      })),
    ]);
  }
  const heads = getSelectedArrowheads(selected);
  if (selected.some(({ type }) => type === "arrow" || type === "line")) {
    for (const side of ["start", "end"] as const) {
      sections.push([
        side === "start" ? "Start head" : "End head",
        ARROWHEADS.map(([head, label]) => ({
          label,
          isSelected: heads[side] === head,
          run: () => setArrowhead(elements, ids, side, head),
        })),
      ]);
    }
    sections.push([
      "Heads",
      [{ label: "Swap", run: () => swapArrowheads(elements, ids) }],
    ]);
  }
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <ScrollView
        style={[styles.scroll, { backgroundColor: ui.bar }]}
        contentContainerStyle={styles.sheet}
      >
        {sections.map(([title, actions]) => (
          <View key={title} style={styles.section}>
            <Text style={[styles.title, { color: ui.text }]}>{title}</Text>
            <View style={styles.row} accessibilityLabel={title}>
              {actions.map(({ label, run, isSelected }) => (
                <Button
                  key={label}
                  label={`${title}: ${label}`}
                  isSelected={isSelected}
                  onPress={() => onTransform(run())}
                >
                  <Text style={{ color: ui.text, fontSize: 16 }}>{label}</Text>
                </Button>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#00000040" },
  scroll: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    flexGrow: 0,
    maxHeight: "70%",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  sheet: { padding: 16, gap: 12 },
  section: { gap: 4 },
  title: { fontSize: 16, fontWeight: "600" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
