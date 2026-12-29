import { useState } from "react";

import { Button } from "./Button";
import { Sheet, SheetRow } from "./Sheet";

import type { SwitchType } from "./shapeSwitch";

const NAMES: Record<SwitchType, string> = {
  rectangle: "Rectangle",
  diamond: "Diamond",
  ellipse: "Ellipse",
  line: "Line",
  arrow: "Arrow",
};

/** S12: a button that opens the types the selection can switch to. */
export const ShapeSwitch = ({
  types,
  type,
  onSwitch,
}: {
  types: readonly SwitchType[];
  /** of the selection, if it has one */
  type: SwitchType | null;
  onSwitch: (type: SwitchType) => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button label="Shape" onPress={() => setIsOpen(true)} />
      {isOpen && (
        <Sheet title="Switch shape" onClose={() => setIsOpen(false)}>
          <SheetRow>
            {types.map((each) => (
              <Button
                key={each}
                label={NAMES[each]}
                isSelected={each === type}
                onPress={() => {
                  setIsOpen(false);
                  onSwitch(each);
                }}
              />
            ))}
          </SheetRow>
        </Sheet>
      )}
    </>
  );
};
