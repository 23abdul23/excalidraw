import { KEYS } from "@excalidraw/common";
import {
  useApp,
  useExcalidrawContainer,
} from "@excalidraw/excalidraw/components/App.context";
import { useUIAppState } from "@excalidraw/excalidraw/context/ui-appState";
import { useI18n } from "@excalidraw/excalidraw/i18n";
import { useId } from "react";
import { createPortal } from "react-dom";

import { SYSTEM_DESIGN_COMPONENTS } from "../data/systemDesign/components";

import { ComponentPreview } from "./ComponentPreview";
import { placeComponent, placeComponentAtCenter } from "./placement";
import { useComponentDrag } from "./useComponentDrag";

import type { SystemDesignComponent } from "../data/systemDesign/components";
import type { ComponentDrag } from "./useComponentDrag";

/**
 * Credits the owners of the logos ask for, wherever these appear. Their fixed
 * wording, hence neither translated nor shortened:
 * - https://redis.io/legal/trademark-policy/
 * - https://www.oracle.com/legal/trademarks/
 */
const LOGO_CREDITS = [
  "Redis is a registered trademark of Redis Ltd. Any rights therein are reserved to Redis Ltd.",
  "Oracle, Java, MySQL, and NetSuite are registered trademarks of Oracle and/or its affiliates. Other names may be trademarks of their respective owners.",
];

const COMPONENTS_BY_CATEGORY = SYSTEM_DESIGN_COMPONENTS.reduce(
  (categories, component) => {
    const components = categories.get(component.category);
    if (components) {
      components.push(component);
    } else {
      categories.set(component.category, [component]);
    }
    return categories;
  },
  new Map<SystemDesignComponent["category"], SystemDesignComponent[]>(),
);

const DragPreview = ({ drag }: { drag: ComponentDrag }) => {
  const { container } = useExcalidrawContainer();
  const { zoom } = useApp().state;
  return (
    container &&
    createPortal(
      <div
        className="system-design-drag-preview"
        data-testid="system-design-drag-preview"
        style={{
          left: drag.clientX,
          top: drag.clientY,
          transform: `translate(-50%, -50%) scale(${zoom.value})`,
        }}
      >
        <ComponentPreview component={drag.component} showLabel />
      </div>,
      container,
    )
  );
};

export const SystemDesignComponents = () => {
  const app = useApp();
  const { t } = useI18n();
  // the drag preview follows the zoom
  useUIAppState();
  const id = useId();

  const { drag, onPointerDown, isTap } = useComponentDrag(
    (component, point) => {
      if (placeComponent(app, component.id, t(component.labelKey), point)) {
        app.focusContainer();
      }
    },
  );

  const placeAtCenter = (component: SystemDesignComponent) =>
    placeComponentAtCenter(app, component.id, t(component.labelKey));

  return (
    <div
      className="system-design-components"
      onKeyDown={(event) => {
        // these activate the focused button: the editor mustn't also take them
        // as its own shortcuts (edit the selected element's text, pan)
        if (event.key === KEYS.ENTER || event.key === KEYS.SPACE) {
          event.stopPropagation();
        }
      }}
      // a long press isn't a request for the browser's menu
      onContextMenu={(event) => event.preventDefault()}
    >
      {[...COMPONENTS_BY_CATEGORY].map(([category, components]) => (
        <section key={category} aria-labelledby={`${id}-${category}`}>
          <h3 id={`${id}-${category}`}>
            {t(`systemDesign.categories.${category}`)}
          </h3>
          <div className="system-design-components__grid">
            {components.map((component) => (
              <button
                key={component.id}
                type="button"
                className="system-design-component"
                data-testid={`system-design-component-${component.id}`}
                onPointerDown={(event) => onPointerDown(component, event)}
                onClick={(event) => {
                  if (!isTap(event)) {
                    return;
                  }
                  // keep the focus on the button for keyboard users
                  if (placeAtCenter(component) && event.detail > 0) {
                    app.focusContainer();
                  }
                }}
              >
                <ComponentPreview component={component} />
                <span>{t(component.labelKey)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      <footer className="system-design-credits" lang="en" dir="ltr">
        {LOGO_CREDITS.map((credit) => (
          <p key={credit}>{credit}</p>
        ))}
      </footer>
      {drag && <DragPreview drag={drag} />}
    </div>
  );
};
