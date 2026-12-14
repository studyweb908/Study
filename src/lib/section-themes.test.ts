import test from "node:test";
import assert from "node:assert/strict";
import { mainNav } from "./navigation";
import {
  getSectionTheme,
  getSectionThemeId,
  SECTION_THEMES,
} from "./section-themes";

test("every mainNav route resolves to a dedicated section theme", () => {
  const seen = new Set<string>();
  for (const item of mainNav) {
    const id = getSectionThemeId(item.href);
    assert.ok(SECTION_THEMES[id], `Missing theme metadata for ${item.href}`);
    assert.ok(!seen.has(id), `Duplicate theme "${id}" assigned to ${item.href}`);
    seen.add(id);
  }
  assert.equal(seen.size, mainNav.length);
});

test("every section theme uses a unique light and dark accent color", () => {
  const lightColors = new Set<string>();
  const darkColors = new Set<string>();
  for (const theme of Object.values(SECTION_THEMES)) {
    assert.ok(
      !lightColors.has(theme.accentLight.toLowerCase()),
      `Duplicate light accent ${theme.accentLight} on ${theme.id}`
    );
    assert.ok(
      !darkColors.has(theme.accentDark.toLowerCase()),
      `Duplicate dark accent ${theme.accentDark} on ${theme.id}`
    );
    lightColors.add(theme.accentLight.toLowerCase());
    darkColors.add(theme.accentDark.toLowerCase());
  }
});

test("nested sub-routes inherit their parent section theme", () => {
  assert.equal(getSectionThemeId("/workspace/ws-123"), "workspace");
  assert.equal(getSectionThemeId("/groups/grp-99"), "groups");
  assert.equal(getSectionTheme("/mind-maps/new").id, "mind-maps");
  assert.equal(getSectionTheme("/settings/profile").id, "settings");
  assert.equal(getSectionThemeId(undefined), "dashboard");
});
