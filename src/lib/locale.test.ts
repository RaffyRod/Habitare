import { describe, expect, it } from "vitest";
import { translate } from "../i18n/messages";
import {
  DEFAULT_LOCALE,
  formatMessage,
  isAppLocale,
  resolveLocale,
} from "./locale";

describe("locale", () => {
  it("defaults to Spanish", () => {
    expect(DEFAULT_LOCALE).toBe("es");
    expect(resolveLocale(null)).toBe("es");
    expect(isAppLocale("en")).toBe(true);
    expect(isAppLocale("fr")).toBe(false);
  });

  it("translates keys and interpolates vars", () => {
    expect(translate("es", "nav.users")).toBe("Usuarios y permisos");
    expect(translate("en", "nav.users")).toBe("Users & permissions");
    expect(translate("en", "users.editTitle", { user: "lperez" })).toBe(
      "Screens · lperez",
    );
    expect(translate("es", "config.languageTitle")).toBe("Idioma");
    expect(translate("en", "config.languageTitle")).toBe("Language");
    expect(formatMessage("Hello {name}", { name: "Habitare" })).toBe(
      "Hello Habitare",
    );
  });
});
