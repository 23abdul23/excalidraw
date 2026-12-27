import { DRAGGING_THRESHOLD, EVENT, KEYS } from "@excalidraw/common";
import { useApp } from "@excalidraw/excalidraw/components/App.context";
import { useCallback, useEffect, useRef, useState } from "react";

import type { SystemDesignComponent } from "../data/systemDesign/components";

export type ComponentDrag = {
  component: SystemDesignComponent;
  clientX: number;
  clientY: number;
};

type Press = {
  component: SystemDesignComponent;
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
};

/**
 * Dragging a component out of the panel with a pen, finger or mouse. Uses
 * pointer events: HTML5 drag and drop can't be relied on for pen and touch.
 *
 * A press becomes a drag past `DRAGGING_THRESHOLD`; one that stays put is left
 * to the button's click. When the browser takes the press over to scroll the
 * panel it fires a pointercancel, which ends it here.
 */
export const useComponentDrag = (
  onDrop: (
    component: SystemDesignComponent,
    point: { clientX: number; clientY: number },
  ) => void,
) => {
  const app = useApp();
  const [drag, setDrag] = useState<ComponentDrag | null>(null);

  const onDropRef = useRef(onDrop);
  useEffect(() => {
    onDropRef.current = onDrop;
  });

  const pressRef = useRef<Press | null>(null);
  /** the latest press was a drag, so the click that may follow isn't a tap */
  const wasDragRef = useRef(false);
  const removeListenersRef = useRef<(() => void) | null>(null);

  const end = useCallback(() => {
    pressRef.current = null;
    removeListenersRef.current?.();
    removeListenersRef.current = null;
    setDrag(null);
  }, []);

  useEffect(() => end, [end]);

  const onPointerDown = useCallback(
    (component: SystemDesignComponent, event: React.PointerEvent) => {
      // a second pointer (e.g. a palm) doesn't take over the press in progress
      if (event.button !== 0 || pressRef.current) {
        return;
      }
      wasDragRef.current = false;
      pressRef.current = {
        component,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        dragging: false,
      };

      const { ownerWindow, ownerDocument } = app;

      const onPointerMove = (event: PointerEvent) => {
        const press = pressRef.current;
        if (!press || event.pointerId !== press.pointerId) {
          return;
        }
        if (
          !press.dragging &&
          Math.hypot(
            event.clientX - press.startX,
            event.clientY - press.startY,
          ) < DRAGGING_THRESHOLD
        ) {
          return;
        }
        press.dragging = true;
        wasDragRef.current = true;
        setDrag({
          component: press.component,
          clientX: event.clientX,
          clientY: event.clientY,
        });
      };

      const onPointerUp = (event: PointerEvent) => {
        const press = pressRef.current;
        if (!press || event.pointerId !== press.pointerId) {
          return;
        }
        end();
        if (!press.dragging) {
          return;
        }
        // sees through the implicit capture a pen or touch gives the button
        // (jsdom doesn't implement it)
        const target = (ownerDocument.elementFromPoint?.(
          event.clientX,
          event.clientY,
        ) ?? event.target) as Element | null;
        if (target?.closest?.(".excalidraw__canvas")) {
          onDropRef.current(press.component, {
            clientX: event.clientX,
            clientY: event.clientY,
          });
        }
      };

      const onPointerCancel = (event: PointerEvent) => {
        if (event.pointerId === pressRef.current?.pointerId) {
          end();
        }
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === KEYS.ESCAPE && pressRef.current?.dragging) {
          event.stopPropagation();
          end();
        }
      };

      ownerWindow.addEventListener(EVENT.POINTER_MOVE, onPointerMove);
      ownerWindow.addEventListener(EVENT.POINTER_UP, onPointerUp);
      ownerWindow.addEventListener(EVENT.POINTER_CANCEL, onPointerCancel);
      ownerWindow.addEventListener(EVENT.BLUR, end);
      ownerWindow.addEventListener(EVENT.KEYDOWN, onKeyDown, true);
      removeListenersRef.current = () => {
        ownerWindow.removeEventListener(EVENT.POINTER_MOVE, onPointerMove);
        ownerWindow.removeEventListener(EVENT.POINTER_UP, onPointerUp);
        ownerWindow.removeEventListener(EVENT.POINTER_CANCEL, onPointerCancel);
        ownerWindow.removeEventListener(EVENT.BLUR, end);
        ownerWindow.removeEventListener(EVENT.KEYDOWN, onKeyDown, true);
      };
    },
    [app, end],
  );

  /** whether a click on a component is a tap, not the tail of a drag */
  const isTap = useCallback(
    // a keyboard click has no `detail`, and no press before it
    (event: React.MouseEvent) => event.detail === 0 || !wasDragRef.current,
    [],
  );

  return { drag, onPointerDown, isTap };
};
