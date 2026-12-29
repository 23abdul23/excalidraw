import { expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ I18nManager: {} }));

const { getLocaleName, setLocale, t } = await import("./i18n");

it("finds the website's language file for an Android locale", () => {
  expect(getLocaleName("de_DE")).toBe("de-DE");
  expect(getLocaleName("pt-BR")).toBe("pt-BR");
  expect(getLocaleName("pt_AO")).toBe("pt-BR");
  expect(getLocaleName("kaa")).toBe("kaa");
  expect(getLocaleName("xx_YY")).toBe("en");
});

it("translates what the website has, and keeps the rest English", () => {
  setLocale("de_DE");
  expect(t("Rectangle")).toBe("Rechteck");
  expect(t("Undo")).toBe("Rückgängig machen");
  expect(t("Finger draws")).toBe("Finger draws");
  setLocale("en_US");
  expect(t("Pen")).toBe("Pen");
});
