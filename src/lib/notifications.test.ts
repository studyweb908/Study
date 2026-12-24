import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCreationNotificationPayload,
  buildDailyStudyNotificationPayload,
  buildOnOpenNotificationSummary,
  buildReminderNotificationPayload,
  buildStreakRiskNotificationPayload,
  DEFAULT_NOTIFICATION_PREFS,
  evaluateDailyStreakReminder,
  evaluateDailyStudyNotification,
  findDuePlannerReminders,
  mergeUniqueNotifications,
  normalizeNotificationPrefs,
  parseScheduledTaskTimestamp,
  shouldDeliverExternalSystemNotification,
  shouldDeliverNotificationKind,
  shouldShowNotificationPermissionPrompt,
  STREAK_RISK_NOTIFICATION_BODY,
  type StoredNotificationRecord,
} from "./notifications";

test("normalizeNotificationPrefs sanitizes partial objects and falls back safely", () => {
  assert.deepEqual(normalizeNotificationPrefs(null), DEFAULT_NOTIFICATION_PREFS);
  assert.deepEqual(
    normalizeNotificationPrefs({
      studyReminders: false,
      groupMessages: false,
      weeklyReport: "invalid",
    }),
    {
      studyReminders: false,
      quizResults: true,
      groupMessages: false,
      weeklyReport: true,
      browserPushEnabled: true,
    }
  );
});

test("shouldDeliverNotificationKind respects user toggles", () => {
  const prefs = {
    ...DEFAULT_NOTIFICATION_PREFS,
    studyReminders: false,
    groupMessages: true,
    weeklyReport: false,
  };
  assert.equal(shouldDeliverNotificationKind("reminder", prefs), false);
  assert.equal(shouldDeliverNotificationKind("group", prefs), true);
  assert.equal(shouldDeliverNotificationKind("digest", prefs), false);
  assert.equal(shouldDeliverNotificationKind("ai", prefs), true);
});

test("parseScheduledTaskTimestamp parses dueDate + 12h/24h scheduledTime accurately", () => {
  const morning = parseScheduledTaskTimestamp("2026-12-20T00:00:00.000Z", "9:30 AM");
  const evening = parseScheduledTaskTimestamp("2026-12-20T00:00:00.000Z", "6:15 PM");
  assert.ok(morning !== null && evening !== null);
  assert.equal(evening - morning, (8 * 60 + 45) * 60_000);

  assert.equal(parseScheduledTaskTimestamp(undefined, "10:00 AM"), null);
  assert.equal(parseScheduledTaskTimestamp("not-a-date", "10:00 AM"), null);
});

test("findDuePlannerReminders finds upcoming and overdue unsent tasks while ignoring Done/sent tasks", () => {
  const now = new Date(2026, 11, 20, 10, 0, 0, 0).getTime();
  const tasks = [
    {
      _id: "t-due-soon",
      title: "Biology Chapter 4 Review",
      status: "Pending" as const,
      scheduledTime: "10:10 AM",
      dueDate: "2026-12-20",
      reminderSent: false,
    },
    {
      _id: "t-overdue",
      title: "Calculus Practice Set",
      status: "In Progress" as const,
      scheduledTime: "09:30 AM",
      dueDate: "2026-12-20",
      reminderSent: false,
    },
    {
      _id: "t-done",
      title: "Completed Flashcards",
      status: "Done" as const,
      scheduledTime: "09:45 AM",
      dueDate: "2026-12-20",
      reminderSent: false,
    },
    {
      _id: "t-already-sent",
      title: "History Essay Outline",
      status: "Pending" as const,
      scheduledTime: "10:05 AM",
      dueDate: "2026-12-20",
      reminderSent: true,
    },
    {
      _id: "t-later",
      title: "Physics Mock Exam",
      status: "Pending" as const,
      scheduledTime: "03:00 PM",
      dueDate: "2026-12-20",
      reminderSent: false,
    },
  ];

  const due = findDuePlannerReminders(tasks, now, {
    leadMinutes: 15,
    lookbackHours: 24,
  });
  assert.deepEqual(
    due.map((m) => ({ id: m.task._id, isOverdue: m.isOverdue })),
    [
      { id: "t-overdue", isOverdue: true },
      { id: "t-due-soon", isOverdue: false },
    ]
  );

  const payload = buildReminderNotificationPayload(
    due[1].task,
    due[1].isOverdue,
    "2026-12-20T10:00:00.000Z"
  );
  assert.equal(payload.id, "reminder-t-due-soon");
  assert.equal(payload.href, "/planner");
  assert.equal(payload.kind, "reminder");
  assert.match(payload.subject, /Biology Chapter 4 Review/);
});

test("buildOnOpenNotificationSummary surfaces queued notifications or today's pending tasks on open", () => {
  const serverItem: StoredNotificationRecord = {
    id: "group-msg-1",
    action: "New message in Biology 101",
    subject: "Alex shared lecture summary notes",
    href: "/groups",
    kind: "group",
    time: "2026-12-20T12:00:00.000Z",
  };

  const single = buildOnOpenNotificationSummary({
    serverNotifications: [serverItem],
    todayPendingTasks: [],
    clearedAtMs: 0,
    todayKey: "2026-12-20",
    alreadySurfacedTodayDigest: false,
    nowIso: "2026-12-20T12:05:00.000Z",
  });
  assert.equal(single?.id, "group-msg-1");

  const multi = buildOnOpenNotificationSummary({
    serverNotifications: [
      serverItem,
      { ...serverItem, id: "reminder-2", action: "Study task due now" },
    ],
    todayPendingTasks: [],
    clearedAtMs: 0,
    todayKey: "2026-12-20",
    alreadySurfacedTodayDigest: false,
    nowIso: "2026-12-20T12:05:00.000Z",
  });
  assert.equal(multi?.action, "2 new notifications");

  const dailyFallback = buildOnOpenNotificationSummary({
    serverNotifications: [],
    todayPendingTasks: [
      {
        _id: "t1",
        title: "Revise Organic Chemistry",
        status: "Pending",
        scheduledTime: "04:00 PM",
      },
      {
        _id: "t2",
        title: "Practice Quiz",
        status: "In Progress",
        scheduledTime: "06:00 PM",
      },
    ],
    clearedAtMs: 0,
    todayKey: "2026-12-20",
    alreadySurfacedTodayDigest: false,
    nowIso: "2026-12-20T12:05:00.000Z",
  });
  assert.equal(dailyFallback?.id, "on-open-plan-2026-12-20");
  assert.match(dailyFallback?.subject || "", /Revise Organic Chemistry/);

  const suppressed = buildOnOpenNotificationSummary({
    serverNotifications: [],
    todayPendingTasks: [
      {
        _id: "t1",
        title: "Revise Organic Chemistry",
        status: "Pending",
        scheduledTime: "04:00 PM",
      },
    ],
    clearedAtMs: 0,
    todayKey: "2026-12-20",
    alreadySurfacedTodayDigest: true,
    nowIso: "2026-12-20T12:05:00.000Z",
  });
  assert.equal(suppressed, null);
});

test("mergeUniqueNotifications deduplicates, filters dismissed/cleared items, and sorts newest first", () => {
  const older: StoredNotificationRecord = {
    id: "n-1",
    action: "Older",
    subject: "One",
    href: "/planner",
    kind: "reminder",
    time: "2026-12-20T09:00:00.000Z",
  };
  const newer: StoredNotificationRecord = {
    id: "n-2",
    action: "Newer",
    subject: "Two",
    href: "/assistant",
    kind: "ai",
    time: "2026-12-20T11:00:00.000Z",
  };
  const dismissed: StoredNotificationRecord = {
    id: "n-3",
    action: "Dismissed",
    subject: "Three",
    href: "/groups",
    kind: "group",
    time: "2026-12-20T12:00:00.000Z",
  };

  const merged = mergeUniqueNotifications(
    [older],
    [newer, older, dismissed],
    new Date("2026-12-20T08:00:00.000Z").getTime(),
    new Set(["n-3"])
  );

  assert.deepEqual(
    merged.map((m) => m.id),
    ["n-2", "n-1"]
  );
});

test("buildCreationNotificationPayload creates accurate notifications for quizzes, decks, mind maps, and workspaces", () => {
  const nowIso = "2026-12-21T12:00:00.000Z";
  const quiz = buildCreationNotificationPayload({
    kind: "quiz",
    title: "Cell Biology Quiz",
    workspaceName: "Bio 101",
    workspaceId: "ws-1",
    resourceId: "q-1",
    nowIso,
  });
  assert.equal(quiz.id, "created-quiz-q-1");
  assert.equal(quiz.action, "New quiz ready");
  assert.match(quiz.subject, /Bio 101: Cell Biology Quiz/);
  assert.equal(quiz.href, "/workspace/ws-1");

  const deck = buildCreationNotificationPayload({
    kind: "flashcards",
    title: "Thermodynamics Deck",
    resourceId: "d-9",
    nowIso,
  });
  assert.equal(deck.href, "/flashcards");
  assert.equal(deck.ctaLabel, "Study cards");
});

test("evaluateDailyStreakReminder fires only once per day after threshold when user did not log in or study today", () => {
  const eveningUtcMs = new Date("2026-12-21T18:30:00.000Z").getTime();

  const due = evaluateDailyStreakReminder({
    nowMs: eveningUtcMs,
    lastLoginDateKey: "2026-12-20",
    lastActivityDateKey: "2026-12-20",
    sentDateKeys: [],
    studyRemindersEnabled: true,
    timezoneOffsetMinutes: 0,
    minHourLocal: 17,
  });
  assert.equal(due.shouldSend, true);
  assert.equal(due.reason, "due");
  assert.equal(due.todayKey, "2026-12-21");

  const payload = buildStreakRiskNotificationPayload(due.todayKey, "2026-12-21T18:30:00.000Z");
  assert.equal(payload.subject, STREAK_RISK_NOTIFICATION_BODY);
  assert.equal(payload.kind, "reminder");

  const loggedToday = evaluateDailyStreakReminder({
    nowMs: eveningUtcMs,
    lastLoginDateKey: "2026-12-21",
    lastActivityDateKey: "2026-12-20",
    sentDateKeys: [],
    studyRemindersEnabled: true,
  });
  assert.equal(loggedToday.shouldSend, false);
  assert.equal(loggedToday.reason, "logged_in_today");

  const alreadySent = evaluateDailyStreakReminder({
    nowMs: eveningUtcMs,
    lastLoginDateKey: "2026-12-20",
    sentDateKeys: ["2026-12-21"],
    studyRemindersEnabled: true,
  });
  assert.equal(alreadySent.shouldSend, false);
  assert.equal(alreadySent.reason, "already_sent_today");
});

test("evaluateDailyStudyNotification fires automatically once per day when background push is enabled", () => {
  const morningUtcMs = new Date("2026-12-22T10:15:00.000Z").getTime();
  const earlyUtcMs = new Date("2026-12-22T06:00:00.000Z").getTime();

  const due = evaluateDailyStudyNotification({
    nowMs: morningUtcMs,
    sentDateKeys: ["2026-12-21"],
    studyRemindersEnabled: true,
    browserPushEnabled: true,
    hasPushSubscription: true,
    timezoneOffsetMinutes: 0,
  });
  assert.equal(due.shouldSend, true);
  assert.equal(due.reason, "due");
  assert.equal(due.todayKey, "2026-12-22");

  const early = evaluateDailyStudyNotification({
    nowMs: earlyUtcMs,
    sentDateKeys: [],
    studyRemindersEnabled: true,
    browserPushEnabled: true,
    hasPushSubscription: true,
    timezoneOffsetMinutes: 0,
  });
  assert.equal(early.shouldSend, false);
  assert.equal(early.reason, "before_daily_hour");

  const alreadySent = evaluateDailyStudyNotification({
    nowMs: morningUtcMs,
    sentDateKeys: ["2026-12-22"],
    studyRemindersEnabled: true,
    browserPushEnabled: true,
    hasPushSubscription: true,
  });
  assert.equal(alreadySent.shouldSend, false);
  assert.equal(alreadySent.reason, "already_sent_today");

  const disabledPush = evaluateDailyStudyNotification({
    nowMs: morningUtcMs,
    sentDateKeys: [],
    studyRemindersEnabled: true,
    browserPushEnabled: false,
    hasPushSubscription: true,
  });
  assert.equal(disabledPush.shouldSend, false);
  assert.equal(disabledPush.reason, "push_disabled");

  const withTasksPayload = buildDailyStudyNotificationPayload({
    todayKey: "2026-12-22",
    nowIso: "2026-12-22T10:15:00.000Z",
    pendingTasks: [
      {
        _id: "t-1",
        title: "Neurobiology flashcards",
        status: "Pending",
        scheduledTime: "11:00 AM",
      },
      {
        _id: "t-2",
        title: "Practice quiz",
        status: "Pending",
        scheduledTime: "04:00 PM",
      },
    ],
  });
  assert.equal(withTasksPayload.id, "daily-study-2026-12-22");
  assert.equal(withTasksPayload.href, "/planner");
  assert.match(withTasksPayload.subject, /Neurobiology flashcards/);

  const emptyPayload = buildDailyStudyNotificationPayload({
    todayKey: "2026-12-22",
    nowIso: "2026-12-22T10:15:00.000Z",
    pendingTasks: [],
  });
  assert.equal(emptyPayload.href, "/dashboard");
  assert.match(emptyPayload.subject, /daily study session/i);
});

test("shouldShowNotificationPermissionPrompt reminds user on every visit unless granted or unsupported", () => {
  assert.equal(
    shouldShowNotificationPermissionPrompt({ permissionStatus: "default" }),
    true
  );
  assert.equal(
    shouldShowNotificationPermissionPrompt({ permissionStatus: "denied" }),
    true
  );
  assert.equal(
    shouldShowNotificationPermissionPrompt({
      permissionStatus: "default",
      dismissedThisVisit: true,
    }),
    false
  );
  assert.equal(
    shouldShowNotificationPermissionPrompt({ permissionStatus: "granted" }),
    false
  );
  assert.equal(
    shouldShowNotificationPermissionPrompt({ permissionStatus: "unsupported" }),
    false
  );

  assert.equal(shouldDeliverExternalSystemNotification("granted"), true);
  assert.equal(shouldDeliverExternalSystemNotification("default"), false);
  assert.equal(shouldDeliverExternalSystemNotification("denied"), false);
  assert.equal(shouldDeliverExternalSystemNotification("unsupported"), false);
});


