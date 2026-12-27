import type {
  GroupChallengeSubmission,
  GroupLiveSession,
  GroupQuizChallenge,
  GroupRoomPresenceEntry,
} from "@/lib/group-room";

export type GroupRoomStreamEvent =
  | { type: "connected"; groupId: string; serverNow: number }
  | { type: "presence:updated"; groupId: string; presence: GroupRoomPresenceEntry[]; serverNow: number }
  | { type: "session:updated"; groupId: string; liveSession: GroupLiveSession; serverNow: number }
  | {
      type: "chat:message";
      groupId: string;
      messages: {
        userId?: string;
        userName: string;
        role?: string;
        text: string;
        createdAt: string;
      }[];
      serverNow: number;
    }
  | { type: "tasks:updated"; groupId: string; tasks: unknown[]; serverNow: number }
  | { type: "files:updated"; groupId: string; files: unknown[]; serverNow: number }
  | { type: "planner:updated"; groupId: string; plannerItems: unknown[]; serverNow: number }
  | { type: "announcements:updated"; groupId: string; announcements: unknown[]; serverNow: number }
  | {
      type: "challenge:created";
      groupId: string;
      challenge: GroupQuizChallenge;
      serverNow: number;
    }
  | {
      type: "challenge:deleted";
      groupId: string;
      challengeId: string;
      serverNow: number;
    }
  | {
      type: "challenge:submitted";
      groupId: string;
      challengeId: string;
      submission: GroupChallengeSubmission;
      submissions: GroupChallengeSubmission[];
      serverNow: number;
    };

type Subscriber = (event: GroupRoomStreamEvent) => void;

const globalBusKey = "__studyweb_group_room_bus__" as const;
type GlobalWithBus = typeof globalThis & {
  [globalBusKey]?: Map<string, Set<Subscriber>>;
};

function getBusMap(): Map<string, Set<Subscriber>> {
  const g = globalThis as GlobalWithBus;
  if (!g[globalBusKey]) {
    g[globalBusKey] = new Map();
  }
  return g[globalBusKey];
}

export function subscribeToGroupRoom(
  groupId: string,
  subscriber: Subscriber
): () => void {
  const bus = getBusMap();
  let set = bus.get(groupId);
  if (!set) {
    set = new Set();
    bus.set(groupId, set);
  }
  set.add(subscriber);

  return () => {
    const currentSet = bus.get(groupId);
    if (!currentSet) return;
    currentSet.delete(subscriber);
    if (currentSet.size === 0) {
      bus.delete(groupId);
    }
  };
}

export function publishGroupRoomEvent(
  groupId: string,
  event: GroupRoomStreamEvent
): void {
  const subscribers = getBusMap().get(groupId);
  if (!subscribers || subscribers.size === 0) return;
  for (const fn of subscribers) {
    try {
      fn(event);
    } catch {
      // Ignore closed stream subscriber errors
    }
  }
}
