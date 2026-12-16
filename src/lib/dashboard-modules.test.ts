import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStackedActivityColumns,
  buildStudyModuleCards,
  filterStudyModules,
} from "./dashboard-modules";

test("filterStudyModules returns the 4 featured pastel cards for All", () => {
  const modules = buildStudyModuleCards({
    studyHours: 7,
    quizzesCompleted: 2,
    flashcardsStudied: 15,
    averageScore: 73,
    weakTopics: 1,
    notesCount: 3,
    overallProgress: 42,
  });
  const all = filterStudyModules(modules, "All");
  assert.equal(all.length, 4);
  assert.deepEqual(
    all.map((m) => m.tone),
    ["rose", "peach", "lavender", "mint"]
  );
  assert.equal(all[0].badge, "7h");
  assert.equal(all[1].badge, "73%");
});

test("filterStudyModules narrows cards by selected study category", () => {
  const modules = buildStudyModuleCards(null);
  const workspaces = filterStudyModules(modules, "Workspaces");
  assert.equal(workspaces.length, 3);
  assert.ok(workspaces.every((m) => m.category === "Workspaces"));
  assert.ok(modules.every((m) => m.href !== "/notes"));

  const planning = filterStudyModules(modules, "Planning");
  assert.equal(planning.length, 2);
  assert.ok(planning.some((m) => m.href === "/planner"));
});

test("buildStackedActivityColumns produces 7 balanced stacked bars for Week and Year", () => {
  const week = buildStackedActivityColumns(
    [
      { day: "Sat", value: 0 },
      { day: "Sun", value: 0 },
      { day: "Mon", value: 0 },
      { day: "Tue", value: 1 },
      { day: "Wed", value: 2 },
      { day: "Thu", value: 4 },
      { day: "Fri", value: 8 },
    ],
    "Week"
  );
  assert.equal(week.length, 7);
  assert.equal(week[6].label, "Fri");
  assert.equal(week[6].total, 8);
  assert.equal(week[6].segments.length, 4);

  const year = buildStackedActivityColumns(undefined, "Year");
  assert.equal(year.length, 7);
  assert.equal(year[6].label, "Dec");
});
