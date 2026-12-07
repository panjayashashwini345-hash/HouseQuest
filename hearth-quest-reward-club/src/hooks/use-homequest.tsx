import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { homequestApi, type ApiMode, type ApiResponse } from "@/services/homequestApi";
import type { HomeQuestState, Member } from "@/services/homequestLocal";

interface HomeQuestContextValue {
  state: HomeQuestState | null;
  mode: ApiMode | null;
  /** Local "today" clock; null until the app has loaded in the browser. */
  now: Date | null;
  activeMemberId: string | null;
  activeMember: Member | null;
  /** Switches the active player right away and saves the switch through the API. */
  setActiveMemberId: (id: string | null) => void;
  /** Runs an API call, stores the new household and returns its result; null when refused. */
  act: <T>(request: () => Promise<ApiResponse<T>>) => Promise<{ result: T } | null>;
}

const HomeQuestContext = createContext<HomeQuestContextValue | null>(null);

export function HomeQuestProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HomeQuestState | null>(null);
  const [mode, setMode] = useState<ApiMode | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  // Shown while a switch is being saved, so the view changes on the tap itself.
  const [pendingActive, setPendingActive] = useState<{ id: string | null } | null>(null);
  const switchCount = useRef(0);

  const act = useCallback<HomeQuestContextValue["act"]>(async (request) => {
    try {
      const response = await request();
      setState(response.state);
      setMode(response.mode);
      setNow(new Date());
      return { result: response.result };
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong. Try again.");
      return null;
    }
  }, []);

  useEffect(() => {
    void act(() => homequestApi.loadHousehold());
    // Keeps "done today" and the spin countdown honest across midnight.
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, [act]);

  const setActiveMemberId = useCallback(
    (id: string | null) => {
      const turn = ++switchCount.current;
      setPendingActive({ id });
      void act(() => homequestApi.switchMember(id)).finally(() => {
        if (switchCount.current === turn) setPendingActive(null);
      });
    },
    [act],
  );

  const activeMemberId = pendingActive ? pendingActive.id : (state?.activeMemberId ?? null);

  const activeMember = useMemo(
    () => state?.members.find((m) => m.id === activeMemberId) ?? null,
    [state, activeMemberId],
  );

  const value = useMemo<HomeQuestContextValue>(
    () => ({
      state,
      mode,
      now,
      activeMemberId: activeMember?.id ?? null,
      activeMember,
      setActiveMemberId,
      act,
    }),
    [state, mode, now, activeMember, setActiveMemberId, act],
  );

  return <HomeQuestContext.Provider value={value}>{children}</HomeQuestContext.Provider>;
}

export function useHomeQuest(): HomeQuestContextValue {
  const value = useContext(HomeQuestContext);
  if (!value) throw new Error("useHomeQuest must be used inside HomeQuestProvider");
  return value;
}
