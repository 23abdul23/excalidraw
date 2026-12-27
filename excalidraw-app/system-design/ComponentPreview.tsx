import { isTextElement } from "@excalidraw/element";
import { useLibraryItemSvg } from "@excalidraw/excalidraw/hooks/useLibraryItemSvg";
import { useI18n } from "@excalidraw/excalidraw/i18n";
import { memo, useMemo, useRef } from "react";

import type { SvgCache } from "@excalidraw/excalidraw/hooks/useLibraryItemSvg";
import type { LibraryItem } from "@excalidraw/excalidraw/types";

import {
  createComponentElements,
  getComponentFiles,
} from "../data/systemDesign/components";

import type { SystemDesignComponent } from "../data/systemDesign/components";

const svgCache: SvgCache = new Map();

/** the component drawn as it lands on the canvas */
export const ComponentPreview = memo(
  ({
    component,
    showLabel = false,
  }: {
    component: SystemDesignComponent;
    showLabel?: boolean;
  }) => {
    const { t, langCode } = useI18n();
    const ref = useRef<HTMLDivElement | null>(null);
    const label = t(component.labelKey);

    const elements = useMemo(() => {
      const elements = createComponentElements(
        component.id,
        label,
      ) as LibraryItem["elements"];
      return showLabel
        ? elements
        : elements.filter((element) => !isTextElement(element));
    }, [component.id, label, showLabel]);

    useLibraryItemSvg(
      showLabel ? `${component.id}:${langCode}` : component.id,
      elements,
      svgCache,
      ref,
      getComponentFiles(component.id),
    );

    return (
      <div className="system-design-preview" ref={ref} aria-hidden="true" />
    );
  },
);
ComponentPreview.displayName = "ComponentPreview";
