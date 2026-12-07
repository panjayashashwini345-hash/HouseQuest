import { createFileRoute } from "@tanstack/react-router";
import { Check, Flame, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";

import {
  AddMemberForm,
  AvatarPicker,
  cardClass,
  LoadingCards,
  NoFamilyCard,
  PageHeader,
} from "@/components/homequest/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHomeQuest } from "@/hooks/use-homequest";
import { cn } from "@/lib/utils";
import { homequestApi } from "@/services/homequestApi";
import { currentStreak, type Member } from "@/services/homequestLocal";

export const Route = createFileRoute("/family")({
  head: () => ({
    meta: [
      { title: "Family — HomeQuest" },
      {
        name: "description",
        content: "Add family members, pick avatars and see everyone's points and streaks.",
      },
      { property: "og:title", content: "Family — HomeQuest" },
      {
        property: "og:description",
        content: "Add family members, pick avatars and see everyone's points and streaks.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FamilyPage,
});

function EditMemberDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const { act } = useHomeQuest();
  const [name, setName] = useState(member.name);
  const [avatar, setAvatar] = useState(member.avatar);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const res = await act(() => homequestApi.updateMember(member.id, { name, avatar }));
    if (!res) return;
    toast.success(`${name.trim()} is updated.`);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit {member.name}</DialogTitle>
          <DialogDescription>Points and streak stay as they are.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="edit-member-name">Name</Label>
            <Input
              id="edit-member-name"
              className="h-11"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              required
            />
          </div>
          <AvatarPicker value={avatar} onChange={setAvatar} />
          <Button type="submit" className="h-12 w-full rounded-xl text-base font-semibold">
            Save changes
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FamilyPage() {
  const { state, now, activeMemberId, setActiveMemberId, act } = useHomeQuest();
  const [editing, setEditing] = useState<Member | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Family"
        subtitle={
          state
            ? `${state.members.length} ${state.members.length === 1 ? "player" : "players"} in ${state.roomName}`
            : "Loading your household…"
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label="Family members">
          {!state || !now ? (
            <LoadingCards />
          ) : state.members.length === 0 ? (
            <NoFamilyCard showAddButton={false}>
              Add the first family member with the form, or try a ready-made example.
            </NoFamilyCard>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {state.members.map((member) => {
                const playing = member.id === activeMemberId;
                return (
                  <li
                    key={member.id}
                    className={cn(
                      cardClass,
                      "flex flex-col gap-4 p-4",
                      playing && "border-primary bg-tint-coral",
                    )}
                  >
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
                      <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-border bg-card text-3xl">
                        {member.avatar}
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-semibold text-foreground">
                          {member.name}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm tabular-nums">
                          <span className="font-semibold text-success-foreground">
                            {member.points} pts
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-tint-amber px-2 py-0.5 text-xs font-semibold text-gold-foreground">
                            <Flame className="size-3" aria-hidden="true" />
                            {currentStreak(member, now)} day streak
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
                      <Button
                        variant={playing ? "outline" : "default"}
                        className="h-11 min-w-0 rounded-xl font-semibold"
                        aria-pressed={playing}
                        onClick={() => setActiveMemberId(playing ? null : member.id)}
                      >
                        {playing && <Check aria-hidden="true" />}
                        <span className="truncate">
                          {playing ? "Playing now" : `Play as ${member.name}`}
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-11 rounded-xl text-muted-foreground"
                        aria-label={`Edit ${member.name}`}
                        onClick={() => setEditing(member)}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-11 rounded-xl text-muted-foreground"
                        aria-label={`Remove ${member.name}`}
                        onClick={() => act(() => homequestApi.leaveRoom(member.id))}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className={cn(cardClass, "h-fit space-y-5 p-5")}>
          <h2 className="text-xl font-semibold text-foreground">Add a family member</h2>
          <AddMemberForm idPrefix="member" />
        </div>
      </div>

      {editing && <EditMemberDialog member={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
