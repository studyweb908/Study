import test from "node:test";
import assert from "node:assert/strict";
import {
  getIndexedDirection,
  getNavIndex,
  getRouteSlideDirection,
} from "./route-transition";

test("getNavIndex matches exact routes and nested sub-routes", () => {
  assert.ok(getNavIndex("/dashboard") >= 0);
  assert.equal(getNavIndex("/planner"), getNavIndex("/planner/week"));
  assert.equal(getNavIndex("/progress"), getNavIndex("/progress/weak-topics"));
  assert.equal(getNavIndex("/quizzes"), getNavIndex("/quizzes/abc123"));
  assert.ok(getNavIndex("/settings") > getNavIndex("/dashboard"));
  assert.equal(getNavIndex("/unknown-route"), -1);
});

test("getRouteSlideDirection computes forward and backward directions across nav order", () => {
  assert.equal(getRouteSlideDirection("/dashboard", "/settings"), 1);
  assert.equal(getRouteSlideDirection("/settings", "/dashboard"), -1);
  assert.equal(getRouteSlideDirection("/assistant", "/voice-tutor"), 1);
  assert.equal(getRouteSlideDirection("/voice-tutor", "/assistant"), -1);
});

test("getRouteSlideDirection handles sub-tabs and detail drill-in/back transitions", () => {
  assert.equal(getRouteSlideDirection("/planner", "/planner/week"), 1);
  assert.equal(getRouteSlideDirection("/planner/week", "/planner"), -1);
  assert.equal(getRouteSlideDirection("/quizzes", "/quizzes/123"), 1);
  assert.equal(getRouteSlideDirection("/quizzes/123", "/quizzes"), -1);
});

test("getIndexedDirection returns 1 when advancing and -1 when moving back", () => {
  assert.equal(getIndexedDirection(0, 1), 1);
  assert.equal(getIndexedDirection(2, 0), -1);
  assert.equal(getIndexedDirection(1, 1), 1);
});
