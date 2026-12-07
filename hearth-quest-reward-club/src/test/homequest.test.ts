import { describe, expect, it } from "vitest";

import {
  addMember,
  completeChore,
  createDemoState,
  createEmptyState,
  earnsStreakBonus,
  HomeQuestError,
  loadSample,
  redeemReward,
  removeMember,
  setActiveMember,
  spin,
  undoChore,
  updateMember,
  type HomeQuestState,
} from "@/services/homequestLocal";

const day1 = new Date(2026, 11, 7, 9, 0);
const day2 = new Date(2026, 11, 8, 9, 0);
const day4 = new Date(2026, 11, 10, 9, 0);

const member = (state: HomeQuestState, id: string) => {
  const found = state.members.find((m) => m.id === id);
  if (!found) throw new Error("member missing");
  return found;
};

// Demo data: Mia starts with 40 points; "Load the dishwasher" is 15 points, +5 streak bonus.
describe("completing quests", () => {
  it("awards the quest's points and starts a streak, with no bonus on day one", () => {
    const { state, result } = completeChore(createDemoState(), "c_dishes", "m_mia", day1);
    expect(result).toEqual({ awarded: 15, bonus: 0, streak: 1 });
    expect(member(state, "m_mia").points).toBe(55);
  });

  it("adds the streak bonus on the second day in a row", () => {
    const first = completeChore(createDemoState(), "c_dishes", "m_mia", day1).state;
    const { state, result } = completeChore(first, "c_dishes", "m_mia", day2);
    expect(result).toEqual({ awarded: 20, bonus: 5, streak: 2 });
    expect(member(state, "m_mia").points).toBe(75);
  });

  it("resets the streak after a missed day", () => {
    const first = completeChore(createDemoState(), "c_dishes", "m_mia", day1).state;
    const { result } = completeChore(first, "c_dishes", "m_mia", day4);
    expect(result).toEqual({ awarded: 15, bonus: 0, streak: 1 });
  });

  it("previews the streak bonus only from the second day in a row", () => {
    const fresh = createDemoState();
    expect(earnsStreakBonus(member(fresh, "m_mia"), day1)).toBe(false);
    const first = completeChore(fresh, "c_dishes", "m_mia", day1).state;
    expect(earnsStreakBonus(member(first, "m_mia"), day1)).toBe(false);
    expect(earnsStreakBonus(member(first, "m_mia"), day2)).toBe(true);
    expect(earnsStreakBonus(member(first, "m_mia"), day4)).toBe(false);
  });

  it("refuses to complete the same quest twice in one day", () => {
    const first = completeChore(createDemoState(), "c_dishes", "m_mia", day1).state;
    expect(() => completeChore(first, "c_dishes", "m_mia", day1)).toThrow(HomeQuestError);
  });

  it("undo gives back the points and the streak", () => {
    const first = completeChore(createDemoState(), "c_dishes", "m_mia", day1).state;
    const second = completeChore(first, "c_dishes", "m_mia", day2).state;
    const undone = undoChore(second, "c_dishes", day2);
    expect(member(undone, "m_mia").points).toBe(55);
    expect(member(undone, "m_mia").streak).toBe(1);
    expect(undone.chores.find((c) => c.id === "c_dishes")?.completion).toBeNull();
  });
});

describe("reward shop", () => {
  it("spends points and logs the redemption", () => {
    const state = redeemReward(createDemoState(), "r_dish", "m_mia", day1);
    expect(member(state, "m_mia").points).toBe(0);
    expect(state.redemptions[0]).toMatchObject({
      rewardTitle: "Skip Dish Duty",
      cost: 40,
      memberName: "Mia",
    });
  });

  it("refuses a reward the member can't afford", () => {
    expect(() => redeemReward(createDemoState(), "r_movie", "m_mia", day1)).toThrow(
      "Mia needs 20 more points",
    );
  });
});

describe("daily mystery spin", () => {
  it("awards the prize once per day per member", () => {
    const { state, result } = spin(createDemoState(), "m_mia", day1, () => 0.99);
    expect(result.prize.points).toBe(50);
    expect(member(state, "m_mia").points).toBe(90);
    expect(() => spin(state, "m_mia", day1)).toThrow(HomeQuestError);
    expect(() => spin(state, "m_leo", day1, () => 0)).not.toThrow();
    expect(() => spin(state, "m_mia", day2, () => 0)).not.toThrow();
  });

  it("adds a bonus quest for the member on a bonus-quest slice", () => {
    const { state, result } = spin(createDemoState(), "m_mia", day1, () => 0.2);
    expect(result.prize.bonusQuest).toBe("Do 10 jumping jacks");
    expect(member(state, "m_mia").points).toBe(40);
    expect(state.chores[0]).toMatchObject({ assigneeId: "m_mia", points: 10 });
  });
});

describe("household members", () => {
  it("starts empty, with no built-in family, quests or rewards", () => {
    const state = createEmptyState();
    expect(state.members).toEqual([]);
    expect(state.chores).toEqual([]);
    expect(state.rewards).toEqual([]);
  });

  it("loads the sample household only while nobody has joined", () => {
    const sample = loadSample(createEmptyState());
    expect(sample.members.length).toBeGreaterThan(0);
    expect(() => loadSample(sample)).toThrow(HomeQuestError);
    const withOne = addMember(createEmptyState(), { name: "Asha", avatar: "🦉" });
    expect(() => loadSample(withOne)).toThrow(HomeQuestError);
  });

  it("switches the active player and refuses someone who is not in the household", () => {
    const state = setActiveMember(createDemoState(), "m_leo");
    expect(state.activeMemberId).toBe("m_leo");
    expect(setActiveMember(state, null).activeMemberId).toBeNull();
    expect(() => setActiveMember(state, "m_nobody")).toThrow(HomeQuestError);
  });

  it("makes the first person to join the active player", () => {
    const state = addMember(createEmptyState(), { name: "Asha", avatar: "🦉" });
    expect(state.activeMemberId).toBe(state.members[0]?.id);
  });

  it("clears the active player when that person is removed", () => {
    const state = removeMember(setActiveMember(createDemoState(), "m_leo"), "m_leo");
    expect(state.activeMemberId).toBeNull();
  });

  it("edits a member's name and avatar without touching their points", () => {
    const state = updateMember(createDemoState(), "m_mia", { name: " Amelia ", avatar: "🦄" });
    expect(member(state, "m_mia")).toMatchObject({ name: "Amelia", avatar: "🦄", points: 40 });
    expect(() => updateMember(state, "m_mia", { name: "  ", avatar: "🦄" })).toThrow(
      HomeQuestError,
    );
  });
});
