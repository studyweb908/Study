import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { isSameHeaderElement } from "./header-equality";

function DummyTopBar({ title, subtitle }: { title: string; subtitle?: string }) {
  return createElement("div", null, title, subtitle);
}

test("isSameHeaderElement returns true for freshly created elements with identical props", () => {
  const a = createElement(DummyTopBar, { title: "Dashboard", subtitle: "Overview" });
  const b = createElement(DummyTopBar, { title: "Dashboard", subtitle: "Overview" });
  assert.equal(isSameHeaderElement(a, b), true);
});

test("isSameHeaderElement returns false when props change", () => {
  const a = createElement(DummyTopBar, { title: "Dashboard", subtitle: "Overview" });
  const b = createElement(DummyTopBar, { title: "My Notes", subtitle: "Overview" });
  assert.equal(isSameHeaderElement(a, b), false);
});

test("isSameHeaderElement handles null and nested link children", () => {
  const a = createElement("a", { href: "/groups" }, ["All groups"]);
  const b = createElement("a", { href: "/groups" }, ["All groups"]);
  assert.equal(isSameHeaderElement(a, b), true);
  assert.equal(isSameHeaderElement(null, a), false);
  assert.equal(isSameHeaderElement(null, null), true);
});
