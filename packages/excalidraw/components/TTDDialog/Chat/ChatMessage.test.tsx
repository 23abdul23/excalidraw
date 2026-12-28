import { render } from "@testing-library/react";
import React from "react";

import { defaultLang, languages, setLanguage, t } from "../../../i18n";

import { ChatMessage } from "./ChatMessage";

const LIMIT_MESSAGE =
  "You've reached today's AI limit. Please come back tomorrow.";

const renderLimitMessage = () =>
  render(
    <ChatMessage
      message={{
        id: "limit",
        type: "warning",
        warningType: "messageLimitExceeded",
        timestamp: new Date(0),
      }}
    />,
  ).container;

describe("AI daily limit message", () => {
  afterEach(async () => {
    await setLanguage(defaultLang);
  });

  it("does not promote Excalidraw+ in English", () => {
    const container = renderLimitMessage();

    expect(container.textContent).toContain(LIMIT_MESSAGE);
    expect(container.textContent).not.toMatch(/excalidraw\+/i);
    expect(container.querySelector("a, button")).toBeNull();
  });

  // its locale file still has the old text with the promotion, under a key
  // that is no longer used
  it("does not promote Excalidraw+ in German", async () => {
    await setLanguage(languages.find((lang) => lang.code === "de-DE")!);
    // German is really loaded
    expect(t("chat.role.user")).toBe("Du");

    const container = renderLimitMessage();

    expect(container.textContent).toContain(LIMIT_MESSAGE);
    expect(container.textContent).not.toMatch(/excalidraw\+/i);
  });
});
