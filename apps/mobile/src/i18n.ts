// V14: the website's translations (packages/excalidraw/locales), in the
// language of Android. Only the app's texts that the website also has are
// translated; the rest stays English.
import { I18nManager } from "react-native";

type Messages = { [key: string]: string | Messages };

/** each loaded only once it is the language */
const LOCALES: Record<string, () => Messages> = {
  "ar-SA": () => require("../../../packages/excalidraw/locales/ar-SA.json"),
  "az-AZ": () => require("../../../packages/excalidraw/locales/az-AZ.json"),
  "bg-BG": () => require("../../../packages/excalidraw/locales/bg-BG.json"),
  "bn-BD": () => require("../../../packages/excalidraw/locales/bn-BD.json"),
  "bn-IN": () => require("../../../packages/excalidraw/locales/bn-IN.json"),
  "ca-ES": () => require("../../../packages/excalidraw/locales/ca-ES.json"),
  "cs-CZ": () => require("../../../packages/excalidraw/locales/cs-CZ.json"),
  "da-DK": () => require("../../../packages/excalidraw/locales/da-DK.json"),
  "de-CH": () => require("../../../packages/excalidraw/locales/de-CH.json"),
  "de-DE": () => require("../../../packages/excalidraw/locales/de-DE.json"),
  "el-GR": () => require("../../../packages/excalidraw/locales/el-GR.json"),
  en: () => require("../../../packages/excalidraw/locales/en.json"),
  "es-ES": () => require("../../../packages/excalidraw/locales/es-ES.json"),
  "eu-ES": () => require("../../../packages/excalidraw/locales/eu-ES.json"),
  "fa-IR": () => require("../../../packages/excalidraw/locales/fa-IR.json"),
  "fi-FI": () => require("../../../packages/excalidraw/locales/fi-FI.json"),
  "fr-FR": () => require("../../../packages/excalidraw/locales/fr-FR.json"),
  "gl-ES": () => require("../../../packages/excalidraw/locales/gl-ES.json"),
  "he-IL": () => require("../../../packages/excalidraw/locales/he-IL.json"),
  "hi-IN": () => require("../../../packages/excalidraw/locales/hi-IN.json"),
  "hu-HU": () => require("../../../packages/excalidraw/locales/hu-HU.json"),
  "id-ID": () => require("../../../packages/excalidraw/locales/id-ID.json"),
  "it-IT": () => require("../../../packages/excalidraw/locales/it-IT.json"),
  "ja-JP": () => require("../../../packages/excalidraw/locales/ja-JP.json"),
  kaa: () => require("../../../packages/excalidraw/locales/kaa.json"),
  "kab-KAB": () => require("../../../packages/excalidraw/locales/kab-KAB.json"),
  "kk-KZ": () => require("../../../packages/excalidraw/locales/kk-KZ.json"),
  "km-KH": () => require("../../../packages/excalidraw/locales/km-KH.json"),
  "ko-KR": () => require("../../../packages/excalidraw/locales/ko-KR.json"),
  "ku-TR": () => require("../../../packages/excalidraw/locales/ku-TR.json"),
  "lt-LT": () => require("../../../packages/excalidraw/locales/lt-LT.json"),
  "lv-LV": () => require("../../../packages/excalidraw/locales/lv-LV.json"),
  "mr-IN": () => require("../../../packages/excalidraw/locales/mr-IN.json"),
  "my-MM": () => require("../../../packages/excalidraw/locales/my-MM.json"),
  "nb-NO": () => require("../../../packages/excalidraw/locales/nb-NO.json"),
  "nl-NL": () => require("../../../packages/excalidraw/locales/nl-NL.json"),
  "nn-NO": () => require("../../../packages/excalidraw/locales/nn-NO.json"),
  "oc-FR": () => require("../../../packages/excalidraw/locales/oc-FR.json"),
  "pa-IN": () => require("../../../packages/excalidraw/locales/pa-IN.json"),
  "pl-PL": () => require("../../../packages/excalidraw/locales/pl-PL.json"),
  "pt-BR": () => require("../../../packages/excalidraw/locales/pt-BR.json"),
  "pt-PT": () => require("../../../packages/excalidraw/locales/pt-PT.json"),
  "ro-RO": () => require("../../../packages/excalidraw/locales/ro-RO.json"),
  "ru-RU": () => require("../../../packages/excalidraw/locales/ru-RU.json"),
  "si-LK": () => require("../../../packages/excalidraw/locales/si-LK.json"),
  "sk-SK": () => require("../../../packages/excalidraw/locales/sk-SK.json"),
  "sl-SI": () => require("../../../packages/excalidraw/locales/sl-SI.json"),
  "sv-SE": () => require("../../../packages/excalidraw/locales/sv-SE.json"),
  "ta-IN": () => require("../../../packages/excalidraw/locales/ta-IN.json"),
  "th-TH": () => require("../../../packages/excalidraw/locales/th-TH.json"),
  "tr-TR": () => require("../../../packages/excalidraw/locales/tr-TR.json"),
  "uk-UA": () => require("../../../packages/excalidraw/locales/uk-UA.json"),
  "uz-UZ": () => require("../../../packages/excalidraw/locales/uz-UZ.json"),
  "vi-VN": () => require("../../../packages/excalidraw/locales/vi-VN.json"),
  "zh-CN": () => require("../../../packages/excalidraw/locales/zh-CN.json"),
  "zh-HK": () => require("../../../packages/excalidraw/locales/zh-HK.json"),
  "zh-TW": () => require("../../../packages/excalidraw/locales/zh-TW.json"),
};

/** the app's English texts, and the website's key for each */
const KEYS: Record<string, string> = {
  Pen: "toolBar.freedraw",
  "Bind text to the container": "labels.bindText",
  "Unbind text": "labels.unbindText",
  "Enable text auto-resizing": "labels.autoResize",
  "Wrap text in a container": "labels.createContainerFromText",
  Eraser: "toolBar.eraser",
  Select: "toolBar.selection",
  Hand: "toolBar.hand",
  Rectangle: "toolBar.rectangle",
  Diamond: "toolBar.diamond",
  Ellipse: "toolBar.ellipse",
  "Sticky note": "toolBar.stickynote",
  Frame: "toolBar.frame",
  Line: "toolBar.line",
  Arrow: "toolBar.arrow",
  Text: "toolBar.text",
  Laser: "toolBar.laser",
  Photo: "toolBar.image",
  "Web embed": "toolBar.embeddable",
  "Keep tool": "labels.preferences_toolLock",
  Undo: "buttons.undo",
  Redo: "buttons.redo",
  Menu: "buttons.menu",
  Delete: "labels.delete",
  "Select all": "labels.selectAll",
  Close: "buttons.close",
  Grid: "labels.toggleGrid",
  "Snap to objects": "buttons.objectsSnapMode",
  "Zen mode": "buttons.zenMode",
  "Exit zen mode": "buttons.exitZenMode",
  "View mode": "labels.viewMode",
  "Clear canvas": "labels.clearCanvas",
  "Canvas colour": "labels.canvasBackground",
  Stats: "stats.title",
  "Gestures and keys": "helpDialog.title",
  "System design mode": "systemDesign.mode",
  Lasso: "toolBar.lasso",
  "Copy text": "labels.copyText",
  "Mermaid to diagram": "toolBar.mermaidToExcalidraw",
  Link: "labels.link.label",
  "Copy link to element": "labels.copyElementLink",
  "Font family": "labels.fontFamily",
  "Font size": "labels.fontSize",
  "Text align": "labels.textAlign",
  Small: "labels.small",
  Medium: "labels.medium",
  Large: "labels.large",
  "Very large": "labels.veryLarge",
  Left: "labels.left",
  Center: "labels.center",
  Right: "labels.right",
  Bigger: "labels.increaseFontSize",
  Smaller: "labels.decreaseFontSize",
};

const lookUp = (messages: Messages, key: string) => {
  let found: string | Messages | undefined = messages;
  for (const part of key.split(".")) {
    found = typeof found === "object" ? found[part] : undefined;
  }
  return typeof found === "string" && found ? found : null;
};

/** The website's language file for an Android locale ("de_DE", "pt-BR",
 * "de"): the same language and country, else the language. */
export const getLocaleName = (locale: string) => {
  const [language, country] = locale.replace("_", "-").split("-");
  const names = Object.keys(LOCALES);
  return (
    names.find((name) => name === `${language}-${country}`) ??
    names.find(
      (name) => name === language || name.startsWith(`${language}-`),
    ) ??
    "en"
  );
};

const getAndroidLocale = () => {
  try {
    return (
      I18nManager.getConstants?.().localeIdentifier ??
      Intl.DateTimeFormat().resolvedOptions().locale
    );
  } catch {
    return "en";
  }
};

let messages: Messages | null = null;

/** Uses this language from now on ("en" for English); for tests. */
export const setLocale = (locale: string) => {
  const name = getLocaleName(locale);
  messages = name === "en" ? {} : LOCALES[name]();
};

/** An English text of the app in Android's language, if the website has it. */
export const t = (text: string) => {
  if (!messages) {
    setLocale(getAndroidLocale() ?? "en");
  }
  const key = KEYS[text];
  return (key && lookUp(messages!, key)) || text;
};

/** A text of the website by its key, in Android's language, else English. */
export const tKey = (key: string) => {
  if (!messages) {
    setLocale(getAndroidLocale() ?? "en");
  }
  return lookUp(messages!, key) ?? lookUp(LOCALES.en(), key) ?? key;
};
