import { useI18n } from "@excalidraw/excalidraw/i18n";
import clsx from "clsx";

export const systemDesignIcon = (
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
    <rect x="8" y="3" width="8" height="5" rx="1.25" />
    <rect x="2.5" y="16" width="7" height="5" rx="1.25" />
    <rect x="14.5" y="16" width="7" height="5" rx="1.25" />
    <path d="M12 8v4M6 16v-4h12v4" />
  </svg>
);

export const SystemDesignToggle = ({
  enabled,
  onChange,
  iconOnly,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  iconOnly: boolean;
}) => {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className={clsx("system-design-button", { active: enabled })}
      aria-label={t("systemDesign.mode")}
      aria-pressed={enabled}
      title={t("systemDesign.mode")}
      data-testid="system-design-toggle"
      onClick={() => onChange(!enabled)}
    >
      {systemDesignIcon}
      {!iconOnly && <span>{t("systemDesign.modeShort")}</span>}
    </button>
  );
};
