import { Region, Sidebar, useEditorInterface } from "@excalidraw/excalidraw";
import { useApp } from "@excalidraw/excalidraw/components/App.context";
import { Island } from "@excalidraw/excalidraw/components/Island";
import { useUIAppState } from "@excalidraw/excalidraw/context/ui-appState";
import { useI18n } from "@excalidraw/excalidraw/i18n";
import { useEffect } from "react";

import { SystemDesignComponents } from "./SystemDesignPanel";
import { SystemDesignToggle } from "./SystemDesignToggle";

import "./SystemDesign.scss";

const SIDEBAR_NAME = "system-design";

const componentsIcon = (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="4" y="4" width="6" height="6" rx="1.25" />
    <rect x="4" y="14" width="6" height="6" rx="1.25" />
    <rect x="14" y="14" width="6" height="6" rx="1.25" />
    <path d="M17 4v6M14 7h6" />
  </svg>
);

/** The phone layout has no room for a panel: components open in a sidebar */
const PhoneComponents = () => {
  const app = useApp();
  const { t } = useI18n();
  const { openSidebar } = useUIAppState();
  const isOpen = openSidebar?.name === SIDEBAR_NAME;

  return (
    <>
      <Region area="top-right">
        <Region.Item order={6}>
          <button
            type="button"
            // `sidebar-trigger` keeps the press from closing the sidebar as an
            // outside click, ahead of the click that toggles it
            className="system-design-button sidebar-trigger"
            aria-label={t("systemDesign.componentsTitle")}
            aria-pressed={isOpen}
            title={t("systemDesign.componentsTitle")}
            data-testid="system-design-components-trigger"
            onClick={() =>
              app.setAppState({
                openSidebar: isOpen ? null : { name: SIDEBAR_NAME },
                openMenu: null,
                openPopup: null,
              })
            }
          >
            {componentsIcon}
          </button>
        </Region.Item>
      </Region>
      <Sidebar name={SIDEBAR_NAME}>
        <Sidebar.Header>
          <h2 className="system-design-sidebar-title">
            {t("systemDesign.componentsTitle")}
          </h2>
        </Sidebar.Header>
        <SystemDesignComponents />
      </Sidebar>
    </>
  );
};

/**
 * The toggle of the System Design mode and, while it's on, the components to
 * place. Rendered as a child of `<Excalidraw>`: turning the mode on or off only
 * mounts or unmounts this UI and never touches the scene.
 */
export const SystemDesignUI = ({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) => {
  const app = useApp();
  const { t } = useI18n();
  const isPhone = useEditorInterface().formFactor === "phone";
  const { viewModeEnabled, zenModeEnabled, openSidebar } = useUIAppState();

  const showComponents = enabled && !viewModeEnabled && !zenModeEnabled;

  // The sidebar only exists on a phone with the mode on. The editor mustn't
  // consider it open otherwise (it even restores that on the next visit).
  const isStaleSidebar =
    openSidebar?.name === SIDEBAR_NAME && !(showComponents && isPhone);
  useEffect(() => {
    if (isStaleSidebar) {
      app.setAppState({ openSidebar: null });
    }
  }, [app, isStaleSidebar]);

  return (
    <>
      <Region area="top-right">
        {/* right before the share button (10) */}
        <Region.Item order={5} priority={20} collapse="render">
          {({ collapsed }) => (
            <SystemDesignToggle
              enabled={enabled}
              iconOnly={collapsed || isPhone}
              onChange={(enabled) => {
                onChange(enabled);
                if (enabled && isPhone && !viewModeEnabled) {
                  app.setAppState({ openSidebar: { name: SIDEBAR_NAME } });
                }
              }}
            />
          )}
        </Region.Item>
      </Region>
      {showComponents &&
        (isPhone ? (
          <PhoneComponents />
        ) : (
          <Region area="center-right">
            <Region.Item
              minHeight={160}
              className="exc-region-item--self-scrolling"
            >
              <div
                className="system-design-panel"
                role="region"
                aria-label={t("systemDesign.componentsTitle")}
              >
                <Island padding={2} data-viewport-ui="side">
                  <SystemDesignComponents />
                </Island>
              </div>
            </Region.Item>
          </Region>
        ))}
    </>
  );
};
