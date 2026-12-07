// HomeQuest rules as pure functions over one household state.
// Used by the demo fallback in homequestApi.ts and mirrored by any real /api backend.

export type Difficulty = "quick" | "medium" | "big";

export interface Member {
  id: string;
  name: string;
  avatar: string;
  points: number;
  streak: number;
  lastActiveDay: string | null;
  /** Streak values from before today's first completion, so an undo can restore them. */
  streakUndo: { day: string; streak: number; lastActiveDay: string | null } | null;
  lastSpinDay: string | null;
}

export interface Completion {
  memberId: string;
  day: string;
  at: string;
  awarded: number;
  bonus: number;
}

export interface Chore {
  id: string;
  title: string;
  points: number;
  difficulty: Difficulty;
  streakBonus: number;
  assigneeId: string | null;
  completion: Completion | null;
}

export interface Reward {
  id: string;
  title: string;
  cost: number;
  icon: string;
}

export interface Redemption {
  id: string;
  rewardTitle: string;
  icon: string;
  cost: number;
  memberId: string;
  memberName: string;
  at: string;
}

export interface HomeQuestState {
  roomId: string;
  roomName: string;
  /** Who is playing right now; null means "everyone". */
  activeMemberId: string | null;
  members: Member[];
  chores: Chore[];
  rewards: Reward[];
  redemptions: Redemption[];
}

export interface SpinPrize {
  label: string;
  points: number;
  bonusQuest: string | null;
}

export interface SpinResult {
  prizeIndex: number;
  prize: SpinPrize;
}

export interface CompleteResult {
  awarded: number;
  bonus: number;
  streak: number;
}

export class HomeQuestError extends Error {}

export const AVATARS = ["🦊", "🐻", "🐼", "🦁", "🐸", "🦄", "🐙", "🐯", "🐰", "🦉", "🐨", "🐵"];

export const DIFFICULTY_POINTS: Record<Difficulty, number> = { quick: 5, medium: 15, big: 30 };

export const SPIN_PRIZES: SpinPrize[] = [
  { label: "+5", points: 5, bonusQuest: null },
  { label: "Bonus quest", points: 0, bonusQuest: "Do 10 jumping jacks" },
  { label: "+10", points: 10, bonusQuest: null },
  { label: "+25", points: 25, bonusQuest: null },
  { label: "+5", points: 5, bonusQuest: null },
  { label: "Bonus quest", points: 0, bonusQuest: "Give someone a compliment" },
  { label: "+15", points: 15, bonusQuest: null },
  { label: "+50", points: 50, bonusQuest: null },
];

const BONUS_QUEST_POINTS = 10;

export function dayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

function previousDayKey(date: Date): string {
  return dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1));
}

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** A streak only counts while the member was active today or yesterday. */
export function currentStreak(member: Member, now: Date): number {
  const active =
    member.lastActiveDay === dayKey(now) || member.lastActiveDay === previousDayKey(now);
  return active ? member.streak : 0;
}

/** Whether this member's next completion today pays the quest's streak bonus (day two onward). */
export function earnsStreakBonus(member: Member, now: Date): boolean {
  const streak = currentStreak(member, now);
  return member.lastActiveDay === dayKey(now) ? streak >= 2 : streak >= 1;
}

export function isDoneToday(chore: Chore, now: Date): boolean {
  return chore.completion?.day === dayKey(now);
}

function findMember(state: HomeQuestState, memberId: string): Member {
  const member = state.members.find((m) => m.id === memberId);
  if (!member) throw new HomeQuestError("That family member is no longer here.");
  return member;
}

function cleanText(value: string, what: string): string {
  const text = value.trim().slice(0, 60);
  if (!text) throw new HomeQuestError(`Give the ${what} a name first.`);
  return text;
}

function cleanPoints(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.round(value)));
}

function replaceMember(state: HomeQuestState, member: Member): Member[] {
  return state.members.map((m) => (m.id === member.id ? member : m));
}

export function addMember(
  state: HomeQuestState,
  input: { name: string; avatar: string },
): HomeQuestState {
  const member: Member = {
    id: newId("m"),
    name: cleanText(input.name, "family member"),
    avatar: input.avatar || "🦊",
    points: 0,
    streak: 0,
    lastActiveDay: null,
    streakUndo: null,
    lastSpinDay: null,
  };
  return {
    ...state,
    members: [...state.members, member],
    // The first person to join starts as the active player.
    activeMemberId: state.members.length === 0 ? member.id : (state.activeMemberId ?? null),
  };
}

export function updateMember(
  state: HomeQuestState,
  memberId: string,
  input: { name: string; avatar: string },
): HomeQuestState {
  const member = findMember(state, memberId);
  const updated: Member = {
    ...member,
    name: cleanText(input.name, "family member"),
    avatar: input.avatar || member.avatar,
  };
  return { ...state, members: replaceMember(state, updated) };
}

/** Switches the active player; null shows everyone. */
export function setActiveMember(state: HomeQuestState, memberId: string | null): HomeQuestState {
  if (memberId !== null) findMember(state, memberId);
  return { ...state, activeMemberId: memberId };
}

export function removeMember(state: HomeQuestState, memberId: string): HomeQuestState {
  return {
    ...state,
    activeMemberId: state.activeMemberId === memberId ? null : (state.activeMemberId ?? null),
    members: state.members.filter((m) => m.id !== memberId),
    chores: state.chores.map((c) => (c.assigneeId === memberId ? { ...c, assigneeId: null } : c)),
  };
}

export function addChore(
  state: HomeQuestState,
  input: {
    title: string;
    points: number;
    difficulty: Difficulty;
    streakBonus: number;
    assigneeId: string | null;
  },
): HomeQuestState {
  const chore: Chore = {
    id: newId("c"),
    title: cleanText(input.title, "quest"),
    points: Math.max(1, cleanPoints(input.points, 500)),
    difficulty: input.difficulty,
    streakBonus: cleanPoints(input.streakBonus, 100),
    assigneeId: state.members.some((m) => m.id === input.assigneeId) ? input.assigneeId : null,
    completion: null,
  };
  return { ...state, chores: [chore, ...state.chores] };
}

export function removeChore(state: HomeQuestState, choreId: string): HomeQuestState {
  return { ...state, chores: state.chores.filter((c) => c.id !== choreId) };
}

export function completeChore(
  state: HomeQuestState,
  choreId: string,
  memberId: string,
  now: Date,
): { state: HomeQuestState; result: CompleteResult } {
  const chore = state.chores.find((c) => c.id === choreId);
  if (!chore) throw new HomeQuestError("That quest is no longer on the board.");
  const today = dayKey(now);
  if (chore.completion?.day === today)
    throw new HomeQuestError("That quest is already done today.");
  const member = findMember(state, memberId);

  let streak = member.streak;
  let streakUndo = member.streakUndo;
  if (member.lastActiveDay !== today) {
    streakUndo = { day: today, streak: member.streak, lastActiveDay: member.lastActiveDay };
    streak = member.lastActiveDay === previousDayKey(now) ? member.streak + 1 : 1;
  }
  // The streak bonus kicks in from the second day in a row.
  const bonus = streak >= 2 ? chore.streakBonus : 0;
  const awarded = chore.points + bonus;

  const updated: Member = {
    ...member,
    points: member.points + awarded,
    streak,
    lastActiveDay: today,
    streakUndo,
  };
  const completion: Completion = { memberId, day: today, at: now.toISOString(), awarded, bonus };
  return {
    state: {
      ...state,
      members: replaceMember(state, updated),
      chores: state.chores.map((c) => (c.id === choreId ? { ...c, completion } : c)),
    },
    result: { awarded, bonus, streak },
  };
}

export function undoChore(state: HomeQuestState, choreId: string, now: Date): HomeQuestState {
  const chore = state.chores.find((c) => c.id === choreId);
  const today = dayKey(now);
  const completion = chore?.completion;
  if (!chore || !completion || completion.day !== today) {
    throw new HomeQuestError("Only quests completed today can be undone.");
  }
  const chores = state.chores.map((c) => (c.id === choreId ? { ...c, completion: null } : c));
  const member = state.members.find((m) => m.id === completion.memberId);
  if (!member) return { ...state, chores };
  if (member.points < completion.awarded) {
    throw new HomeQuestError(`${member.name} already spent those points, so this can't be undone.`);
  }

  let updated: Member = { ...member, points: member.points - completion.awarded };
  const stillActiveToday = chores.some(
    (c) => c.completion?.memberId === member.id && c.completion.day === today,
  );
  if (!stillActiveToday && member.streakUndo?.day === today) {
    updated = {
      ...updated,
      streak: member.streakUndo.streak,
      lastActiveDay: member.streakUndo.lastActiveDay,
      streakUndo: null,
    };
  }
  return { ...state, chores, members: replaceMember(state, updated) };
}

export function addReward(
  state: HomeQuestState,
  input: { title: string; cost: number; icon: string },
): HomeQuestState {
  const reward: Reward = {
    id: newId("r"),
    title: cleanText(input.title, "reward"),
    cost: Math.max(1, cleanPoints(input.cost, 5000)),
    icon: input.icon || "🎁",
  };
  return { ...state, rewards: [...state.rewards, reward] };
}

export function removeReward(state: HomeQuestState, rewardId: string): HomeQuestState {
  return { ...state, rewards: state.rewards.filter((r) => r.id !== rewardId) };
}

export function redeemReward(
  state: HomeQuestState,
  rewardId: string,
  memberId: string,
  now: Date,
): HomeQuestState {
  const reward = state.rewards.find((r) => r.id === rewardId);
  if (!reward) throw new HomeQuestError("That reward is no longer in the shop.");
  const member = findMember(state, memberId);
  if (member.points < reward.cost) {
    throw new HomeQuestError(
      `${member.name} needs ${reward.cost - member.points} more points for this.`,
    );
  }
  const redemption: Redemption = {
    id: newId("x"),
    rewardTitle: reward.title,
    icon: reward.icon,
    cost: reward.cost,
    memberId: member.id,
    memberName: member.name,
    at: now.toISOString(),
  };
  return {
    ...state,
    members: replaceMember(state, { ...member, points: member.points - reward.cost }),
    redemptions: [redemption, ...state.redemptions].slice(0, 100),
  };
}

export function canSpin(member: Member, now: Date): boolean {
  return member.lastSpinDay !== dayKey(now);
}

export function spin(
  state: HomeQuestState,
  memberId: string,
  now: Date,
  random: () => number = Math.random,
): { state: HomeQuestState; result: SpinResult } {
  const member = findMember(state, memberId);
  if (!canSpin(member, now)) {
    throw new HomeQuestError(`${member.name} already spun today. Come back tomorrow!`);
  }
  const prizeIndex = Math.min(SPIN_PRIZES.length - 1, Math.floor(random() * SPIN_PRIZES.length));
  const prize = SPIN_PRIZES[prizeIndex];
  if (!prize) throw new HomeQuestError("The wheel got stuck. Try again.");

  const updated: Member = {
    ...member,
    points: member.points + prize.points,
    lastSpinDay: dayKey(now),
  };
  let chores = state.chores;
  if (prize.bonusQuest) {
    chores = [
      {
        id: newId("c"),
        title: `Bonus: ${prize.bonusQuest}`,
        points: BONUS_QUEST_POINTS,
        difficulty: "quick",
        streakBonus: 0,
        assigneeId: member.id,
        completion: null,
      },
      ...chores,
    ];
  }
  return {
    state: { ...state, chores, members: replaceMember(state, updated) },
    result: { prizeIndex, prize },
  };
}

/** Picks a random quest the member could still do today, or null when the board is clear. */
export function drawQuest(
  state: HomeQuestState,
  memberId: string | null,
  now: Date,
  random: () => number = Math.random,
): Chore | null {
  const open = state.chores.filter(
    (c) => !isDoneToday(c, now) && (!memberId || !c.assigneeId || c.assigneeId === memberId),
  );
  return open[Math.floor(random() * open.length)] ?? null;
}

function seedMember(id: string, name: string, avatar: string, points: number): Member {
  return {
    id,
    name,
    avatar,
    points,
    streak: 0,
    lastActiveDay: null,
    streakUndo: null,
    lastSpinDay: null,
  };
}

function seedChore(
  id: string,
  title: string,
  difficulty: Difficulty,
  streakBonus: number,
  assigneeId: string | null,
): Chore {
  return {
    id,
    title,
    points: DIFFICULTY_POINTS[difficulty],
    difficulty,
    streakBonus,
    assigneeId,
    completion: null,
  };
}

/** A new household starts with nobody and nothing in it. */
export function createEmptyState(): HomeQuestState {
  return {
    roomId: "home",
    roomName: "Our Home",
    activeMemberId: null,
    members: [],
    chores: [],
    rewards: [],
    redemptions: [],
  };
}

/** Fills in the sample household; only allowed while nobody has joined yet. */
export function loadSample(state: HomeQuestState): HomeQuestState {
  if (state.members.length > 0) {
    throw new HomeQuestError("The sample household can only be loaded before anyone has joined.");
  }
  const sample = createDemoState();
  return {
    ...state,
    activeMemberId: null,
    members: sample.members,
    chores: [...state.chores, ...sample.chores],
    rewards: [...state.rewards, ...sample.rewards],
  };
}

/** The optional sample household (also the fixture for the rule tests). */
export function createDemoState(): HomeQuestState {
  return {
    roomId: "home",
    roomName: "Our Home",
    activeMemberId: null,
    members: [
      seedMember("m_mia", "Mia", "🦊", 40),
      seedMember("m_leo", "Leo", "🐼", 25),
      seedMember("m_sam", "Sam", "🦁", 60),
    ],
    chores: [
      seedChore("c_bed", "Make your bed", "quick", 2, null),
      seedChore("c_dishes", "Load the dishwasher", "medium", 5, "m_mia"),
      seedChore("c_plants", "Water the plants", "quick", 2, "m_leo"),
      seedChore("c_trash", "Take out the trash", "medium", 5, "m_sam"),
      seedChore("c_room", "Deep-clean your room", "big", 10, null),
      seedChore("c_table", "Set the dinner table", "quick", 2, null),
    ],
    rewards: [
      { id: "r_movie", title: "Pick Friday Movie Night", cost: 60, icon: "🎬" },
      { id: "r_dish", title: "Skip Dish Duty", cost: 40, icon: "🍽️" },
      { id: "r_snack", title: "Choose Weekend Snack or Gift", cost: 80, icon: "🍿" },
      { id: "r_screen", title: "30 Minutes Extra Screen Time", cost: 50, icon: "🎮" },
    ],
    redemptions: [],
  };
}
