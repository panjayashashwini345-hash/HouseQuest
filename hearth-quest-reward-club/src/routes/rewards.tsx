import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";

import {
  cardClass,
  EmptyCard,
  eyebrowClass,
  LoadingCards,
  NoFamilyCard,
  PageHeader,
  ProgressBar,
} from "@/components/homequest/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHomeQuest } from "@/hooks/use-homequest";
import { cn } from "@/lib/utils";
import { homequestApi } from "@/services/homequestApi";
import type { Member, Reward } from "@/services/homequestLocal";

export const Route = createFileRoute("/rewards")({
  head: () => ({
    meta: [
      { title: "Reward Shop — HomeQuest" },
      {
        name: "description",
        content: "Spend earned points on home perks and gifts, and see what's been redeemed.",
      },
      { property: "og:title", content: "Reward Shop — HomeQuest" },
      {
        property: "og:description",
        content: "Spend earned points on home perks and gifts, and see what's been redeemed.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RewardsPage,
});

const REWARD_ICONS = ["🎁", "🎬", "🍿", "🎮", "🍦", "🛌", "🚲", "🎨"];

function RewardsPage() {
  const { state, activeMember, act } = useHomeQuest();
  const [justRedeemed, setJustRedeemed] = useState<string | null>(null);

  async function redeem(reward: Reward) {
    if (!activeMember) return;
    const res = await act(() => homequestApi.redeemReward(reward.id, activeMember.id));
    if (res) {
      setJustRedeemed(reward.id);
      window.setTimeout(() => setJustRedeemed((id) => (id === reward.id ? null : id)), 2500);
      toast.success(`${activeMember.name} redeemed "${reward.title}"`, {
        description: `${reward.cost} points spent. Enjoy!`,
      });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reward shop"
        subtitle={
          activeMember
            ? `${activeMember.name} has ${activeMember.points} points to spend`
            : "Pick a player in the bar above to redeem perks and gifts"
        }
      />

      {!state ? (
        <LoadingCards />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div className="min-w-0 space-y-4">
            {state.members.length === 0 && (
              <NoFamilyCard>Someone has to earn points before they can be spent.</NoFamilyCard>
            )}

            {state.rewards.length === 0 ? (
              <EmptyCard emoji="🛍️" title="The shop is empty">
                Use the "Add a perk or gift" form to stock the first reward.
              </EmptyCard>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {state.rewards.map((reward) => (
                  <li key={reward.id}>
                    <RewardCard
                      reward={reward}
                      shopper={activeMember}
                      celebrated={justRedeemed === reward.id}
                      onRedeem={() => redeem(reward)}
                      onRemove={() => act(() => homequestApi.removeReward(reward.id))}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside className="space-y-4">
            <NewRewardForm />

            <section aria-labelledby="history" className={cn(cardClass, "overflow-hidden")}>
              <h2 id="history" className={cn(eyebrowClass, "px-5 pt-5")}>
                Redemption history
              </h2>
              {state.redemptions.length === 0 ? (
                <p className="px-5 pt-2 pb-5 text-sm text-muted-foreground">
                  Nothing redeemed yet. Redeemed rewards will be listed here.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-border border-t border-border">
                  {state.redemptions.map((entry) => (
                    <li
                      key={entry.id}
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3"
                    >
                      <span
                        className="flex size-10 items-center justify-center rounded-xl bg-tint-amber text-xl"
                        aria-hidden="true"
                      >
                        {entry.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {entry.rewardTitle}
                        </p>
                        <p className="truncate text-sm text-muted-foreground tabular-nums">
                          {entry.memberName} · {format(new Date(entry.at), "MMM d, h:mm a")}
                        </p>
                      </div>
                      <span className="rounded-full bg-tint-coral px-2.5 py-1 text-xs font-bold text-primary tabular-nums">
                        −{entry.cost}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}

function RewardCard({
  reward,
  shopper,
  celebrated,
  onRedeem,
  onRemove,
}: {
  reward: Reward;
  shopper: Member | null;
  celebrated: boolean;
  onRedeem: () => void;
  onRemove: () => void;
}) {
  const points = shopper?.points ?? 0;
  const missing = shopper ? Math.max(0, reward.cost - points) : 0;
  const affordable = shopper !== null && missing === 0;

  return (
    <article
      className={cn(
        cardClass,
        "flex h-full flex-col overflow-hidden",
        celebrated && "animate-celebrate border-success/50",
      )}
    >
      <div
        className={cn(
          "relative flex items-center justify-between gap-3 px-5 py-4",
          affordable ? "bg-tint-sage" : "bg-tint-amber",
        )}
      >
        <span className="flex size-14 items-center justify-center rounded-2xl bg-card text-3xl">
          {reward.icon}
        </span>
        <span className="rounded-full bg-card px-3 py-1 font-display text-lg font-bold text-foreground tabular-nums">
          {reward.cost} <span className="text-xs font-semibold text-muted-foreground">pts</span>
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <h2 className="text-lg leading-snug font-semibold text-foreground">{reward.title}</h2>
          <Button
            variant="ghost"
            size="icon"
            className="-mt-1 -mr-2 size-9 rounded-xl text-muted-foreground"
            aria-label={`Remove ${reward.title}`}
            onClick={onRemove}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>

        {shopper && (
          <div>
            <div className="flex items-baseline justify-between gap-3 text-sm tabular-nums">
              <span
                className={cn(
                  "font-semibold",
                  celebrated || affordable ? "text-success-foreground" : "text-muted-foreground",
                )}
              >
                {celebrated
                  ? "Redeemed. Enjoy!"
                  : affordable
                    ? `${shopper.name} can get this`
                    : `${missing} more to go`}
              </span>
              <span className="text-muted-foreground">
                {Math.min(points, reward.cost)} / {reward.cost}
              </span>
            </div>
            <ProgressBar
              className="mt-2"
              tone={affordable ? "sage" : "coral"}
              value={points}
              max={reward.cost}
              label={`${shopper.name}'s progress toward ${reward.title}`}
            />
          </div>
        )}

        <Button
          className="mt-auto h-12 rounded-xl text-base font-semibold"
          variant={affordable ? "default" : "secondary"}
          disabled={!affordable}
          onClick={onRedeem}
        >
          {!shopper ? "Pick a player to redeem" : affordable ? "Redeem" : "Keep questing"}
        </Button>
      </div>
    </article>
  );
}

function NewRewardForm() {
  const { act } = useHomeQuest();
  const [title, setTitle] = useState("");
  const [cost, setCost] = useState("50");
  const [icon, setIcon] = useState(REWARD_ICONS[0] ?? "🎁");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const res = await act(() => homequestApi.addReward({ title, cost: Number(cost), icon }));
    if (!res) return;
    setTitle("");
    toast.success("Reward added to the shop.");
  }

  return (
    <form onSubmit={submit} className={cn(cardClass, "space-y-4 p-5")}>
      <div>
        <h2 className="text-lg font-semibold text-foreground">Add a perk or gift</h2>
        <p className="text-sm text-muted-foreground">Something your family can save up for.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="reward-title">Reward name</Label>
        <Input
          id="reward-title"
          className="h-11"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Stay up 30 minutes late"
          maxLength={60}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="reward-cost">Cost in points</Label>
        <Input
          id="reward-cost"
          className="h-11 tabular-nums"
          type="number"
          inputMode="numeric"
          min={1}
          max={5000}
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">Icon</p>
        <div role="group" aria-label="Icon" className="grid grid-cols-8 gap-1.5 lg:grid-cols-4">
          {REWARD_ICONS.map((i) => (
            <button
              key={i}
              type="button"
              aria-pressed={icon === i}
              aria-label={`Icon ${i}`}
              onClick={() => setIcon(i)}
              className={cn(
                "press flex aspect-square max-h-12 cursor-pointer items-center justify-center rounded-xl border text-xl",
                icon === i ? "border-primary bg-tint-coral" : "border-border bg-card",
              )}
            >
              {i}
            </button>
          ))}
        </div>
      </div>
      <Button type="submit" className="h-12 w-full rounded-xl text-base font-semibold">
        <Plus aria-hidden="true" />
        Add to shop
      </Button>
    </form>
  );
}
