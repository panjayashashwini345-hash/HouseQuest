// HomeQuest API client. Talks to /api/* when a backend answers /api/status with
// JSON { ok: true }; otherwise runs the same rules locally and keeps the household
// on this device (demo mode). Every backend response is { state, result }, where
// state is the whole household (HomeQuestState) after the call.
//
// Contract for the backend (netlify/server/index.ts):
//   GET    /api/status                          -> { ok: true }
//   GET    /api/rooms                           household
//   POST   /api/rooms/:id/join                  { name, avatar }      add member
//   PATCH  /api/rooms/:id/members/:memberId     { name, avatar }      edit member
//   DELETE /api/rooms/:id/members/:memberId                           remove member
//   POST   /api/rooms/:id/active                { memberId | null }   switch active player
//   POST   /api/rooms/:id/sample                                      sample household (no members yet)
//   POST   /api/rooms/:id/draw                  { memberId | null }   result: Chore | null
//   GET    /api/chores        POST /api/chores  DELETE /api/chores/:id
//   POST   /api/chores/:id/complete             { memberId }          result: CompleteResult
//   POST   /api/chores/:id/undo
//   GET    /api/rewards       POST /api/rewards DELETE /api/rewards/:id
//   POST   /api/rewards/:id/redeem              { memberId }
//   POST   /api/spin                            { memberId }          result: SpinResult
// A refused move answers 4xx with JSON { error: "message for the family" }.
import * as local from "./homequestLocal";
import {
  HomeQuestError,
  type Chore,
  type CompleteResult,
  type Difficulty,
  type HomeQuestState,
  type SpinResult,
} from "./homequestLocal";

export type ApiMode = "live" | "demo";

export interface ApiResponse<T> {
  state: HomeQuestState;
  result: T;
  mode: ApiMode;
}

type LocalRun<T> = (state: HomeQuestState) => { state: HomeQuestState; result: T };

const STORAGE_KEY = "homequest.state.v2";
const ROOM_ID = "home";

let modePromise: Promise<ApiMode> | null = null;
let forcedDemo = false;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readLocal(): HomeQuestState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isRecord(parsed) && Array.isArray(parsed["members"]) && Array.isArray(parsed["chores"])) {
        return { activeMemberId: null, ...parsed } as unknown as HomeQuestState;
      }
    }
  } catch {
    // Unreadable storage falls through to a fresh, empty household.
  }
  return local.createEmptyState();
}

function writeLocal(state: HomeQuestState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be full or blocked; the session still works in memory.
  }
}

async function requestJson(method: string, path: string, body?: unknown): Promise<unknown> {
  const init: RequestInit = {
    method,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    signal: AbortSignal.timeout(6000),
  };
  if (body !== undefined) init.body = JSON.stringify(body);
  const response = await fetch(path, init);
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) throw new TypeError("Backend did not answer with JSON");
  const data: unknown = await response.json();
  if (!response.ok) {
    // A 4xx with a message is the backend refusing the move, not the backend being down.
    if (response.status < 500 && isRecord(data) && typeof data["error"] === "string") {
      throw new HomeQuestError(data["error"]);
    }
    throw new TypeError(`Backend error ${response.status}`);
  }
  return data;
}

function detectMode(): Promise<ApiMode> {
  if (forcedDemo) return Promise.resolve("demo");
  modePromise ??= requestJson("GET", "/api/status")
    .then((data): ApiMode => (isRecord(data) && data["ok"] === true ? "live" : "demo"))
    .catch((): ApiMode => "demo");
  return modePromise;
}

async function call<T>(
  method: string,
  path: string,
  body: unknown,
  run: LocalRun<T>,
): Promise<ApiResponse<T>> {
  if ((await detectMode()) === "live") {
    try {
      const data = await requestJson(method, path, body);
      if (isRecord(data) && isRecord(data["state"])) {
        return {
          state: data["state"] as unknown as HomeQuestState,
          result: data["result"] as T,
          mode: "live",
        };
      }
      throw new TypeError("Backend response had no state");
    } catch (error) {
      if (error instanceof HomeQuestError) throw error;
      forcedDemo = true; // Backend went away: finish the session on this device.
    }
  }
  const outcome = run(readLocal());
  writeLocal(outcome.state);
  return { ...outcome, mode: "demo" };
}

const only = (next: HomeQuestState) => ({ state: next, result: null });

export const homequestApi = {
  status: () => detectMode(),

  /** GET /api/rooms: the household with members, quests, rewards and history. */
  loadHousehold: () => call<null>("GET", "/api/rooms", undefined, (s) => only(s)),

  /** POST /api/rooms/:id/join: add a family member. */
  joinRoom: (input: { name: string; avatar: string }) =>
    call<null>("POST", `/api/rooms/${ROOM_ID}/join`, input, (s) => only(local.addMember(s, input))),

  updateMember: (memberId: string, input: { name: string; avatar: string }) =>
    call<null>("PATCH", `/api/rooms/${ROOM_ID}/members/${memberId}`, input, (s) =>
      only(local.updateMember(s, memberId, input)),
    ),

  /** POST /api/rooms/:id/active: switch who is playing (null = everyone). */
  switchMember: (memberId: string | null) =>
    call<null>("POST", `/api/rooms/${ROOM_ID}/active`, { memberId }, (s) =>
      only(local.setActiveMember(s, memberId)),
    ),

  /** POST /api/rooms/:id/sample: fill an empty household with sample data. */
  loadSample: () =>
    call<null>("POST", `/api/rooms/${ROOM_ID}/sample`, undefined, (s) => only(local.loadSample(s))),

  leaveRoom: (memberId: string) =>
    call<null>("DELETE", `/api/rooms/${ROOM_ID}/members/${memberId}`, undefined, (s) =>
      only(local.removeMember(s, memberId)),
    ),

  /** POST /api/rooms/:id/draw: pick a random open quest. */
  drawQuest: (memberId: string | null) =>
    call<Chore | null>("POST", `/api/rooms/${ROOM_ID}/draw`, { memberId }, (s) => ({
      state: s,
      result: local.drawQuest(s, memberId, new Date()),
    })),

  listChores: () => call<null>("GET", "/api/chores", undefined, (s) => only(s)),

  addChore: (input: {
    title: string;
    points: number;
    difficulty: Difficulty;
    streakBonus: number;
    assigneeId: string | null;
  }) => call<null>("POST", "/api/chores", input, (s) => only(local.addChore(s, input))),

  removeChore: (choreId: string) =>
    call<null>("DELETE", `/api/chores/${choreId}`, undefined, (s) =>
      only(local.removeChore(s, choreId)),
    ),

  completeChore: (choreId: string, memberId: string) =>
    call<CompleteResult>("POST", `/api/chores/${choreId}/complete`, { memberId }, (s) =>
      local.completeChore(s, choreId, memberId, new Date()),
    ),

  undoChore: (choreId: string) =>
    call<null>("POST", `/api/chores/${choreId}/undo`, undefined, (s) =>
      only(local.undoChore(s, choreId, new Date())),
    ),

  listRewards: () => call<null>("GET", "/api/rewards", undefined, (s) => only(s)),

  addReward: (input: { title: string; cost: number; icon: string }) =>
    call<null>("POST", "/api/rewards", input, (s) => only(local.addReward(s, input))),

  removeReward: (rewardId: string) =>
    call<null>("DELETE", `/api/rewards/${rewardId}`, undefined, (s) =>
      only(local.removeReward(s, rewardId)),
    ),

  redeemReward: (rewardId: string, memberId: string) =>
    call<null>("POST", `/api/rewards/${rewardId}/redeem`, { memberId }, (s) =>
      only(local.redeemReward(s, rewardId, memberId, new Date())),
    ),

  spin: (memberId: string) =>
    call<SpinResult>("POST", "/api/spin", { memberId }, (s) => local.spin(s, memberId, new Date())),
};
