import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  CalendarDays,
  Edit3,
  MoreHorizontal,
  Plus,
  Search,
  Shield,
  Trash2,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, buildQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORY_LABELS, POSITION_LABELS, formatDate, formatTime } from "@/lib/format";
import { initials } from "@/lib/utils";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Pagination } from "@/components/shared/pagination";
import type { Coach, ListResponse, Team, TeamDetail } from "@/types";

const teamSchema = z.object({
  name: z.string().min(2, "Минимум 2 символа"),
  category: z.enum(["ADULT", "U18", "U16", "U14", "U12", "U10", "YOUTH"]),
  ageGroup: z.string().optional(),
  season: z.string().min(4, "Укажите сезон"),
  color: z.string().optional(),
  coachId: z.string().optional(),
});

type TeamForm = z.infer<typeof teamSchema>;

const currentSeason = () => {
  const now = new Date();
  const start = now.getMonth() + 1 >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}/${String(start + 1).slice(2)}`;
};

export function TeamsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("ADMIN", "COACH");
  const canDelete = hasRole("ADMIN");
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Team | null>(null);
  const [deleting, setDeleting] = useState<Team | null>(null);
  const [rosterId, setRosterId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["teams", { page, search }],
    queryFn: () =>
      api<ListResponse<Team>>(`/teams${buildQuery({ page, pageSize: 9, search })}`),
  });

  const { data: coaches } = useQuery({
    queryKey: ["coaches", "options"],
    queryFn: () => api<ListResponse<Coach>>("/coaches?pageSize=100"),
    enabled: canEdit,
  });

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api(`/teams/${deleting.id}`, { method: "DELETE" });
      toast.success(`Команда «${deleting.name}» удалена`);
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ["teams"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось удалить команду");
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Команды"
        description="Составы клуба, тренеры и результаты. Одна команда — один сезонный цикл."
        actions={
          canEdit ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus />
              Новая команда
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-dim" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Поиск команды…"
            className="pl-8"
            aria-label="Поиск команды"
          />
        </div>
        <p className="text-[11.5px] text-ink-dim">
          {data?.meta.total ?? 0} команд · сезон {currentSeason()}
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-44 rounded-lg" />
          ))}
        </div>
      ) : data && data.data.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.data.map((team) => (
            <div
              key={team.id}
              className="group relative flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-primary/25"
            >
              <span
                className="absolute inset-x-0 top-0 h-0.5"
                style={{ backgroundColor: team.color ?? "#4CC2FF" }}
                aria-hidden
              />
              <div className="flex items-start justify-between gap-2 p-4 pb-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex size-10 items-center justify-center rounded-md border text-[13px] font-bold"
                    style={{
                      borderColor: `${team.color ?? "#4CC2FF"}44`,
                      backgroundColor: `${team.color ?? "#4CC2FF"}14`,
                      color: team.color ?? "#4CC2FF",
                    }}
                  >
                    {team.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <h3 className="font-display text-[15px] font-semibold leading-tight">{team.name}</h3>
                    <p className="text-[11px] text-ink-dim">
                      {CATEGORY_LABELS[team.category]} · {team.ageGroup ?? team.season}
                    </p>
                  </div>
                </div>
                {canEdit ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Действия с командой">
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setRosterId(team.id)}>
                        <Users /> Состав
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          setEditing(team);
                          setFormOpen(true);
                        }}
                      >
                        <Edit3 /> Редактировать
                      </DropdownMenuItem>
                      {canDelete ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive" onClick={() => setDeleting(team)}>
                            <Trash2 /> Удалить
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>

              <div className="grid grid-cols-3 divide-x divide-border border-y border-border/70 bg-surface/30 text-center">
                <div className="py-2">
                  <p className="tabular text-[15px] font-semibold">{team._count?.players ?? 0}</p>
                  <p className="text-[9.5px] uppercase tracking-wider text-ink-dim">игроки</p>
                </div>
                <div className="py-2">
                  <p className="tabular text-[15px] font-semibold">{team.stats?.points ?? 0}</p>
                  <p className="text-[9.5px] uppercase tracking-wider text-ink-dim">очки</p>
                </div>
                <div className="py-2">
                  <p className="tabular text-[15px] font-semibold">{team.stats?.games ?? 0}</p>
                  <p className="text-[9.5px] uppercase tracking-wider text-ink-dim">матчи</p>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="flex items-center gap-2 text-[11.5px] text-ink-soft">
                  <Shield className="size-3.5 text-ink-dim" />
                  {team.coach ? (
                    <span>
                      {team.coach.firstName} {team.coach.lastName}
                      {team.coach.specialization ? ` · ${team.coach.specialization}` : ""}
                    </span>
                  ) : (
                    <span className="text-ink-dim">Тренер не назначен</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => setRosterId(team.id)}>
                    <UserRound /> Состав
                  </Button>
                  {canEdit ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditing(team);
                        setFormOpen(true);
                      }}
                    >
                      <Edit3 />
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Users />}
          title={search ? "Команды не найдены" : "В клубе пока нет команд"}
          description={
            search
              ? "Измените поисковый запрос или сбросьте фильтр."
              : "Создайте первую команду, чтобы добавлять игроков, тренировки и матчи."
          }
          action={
            canEdit ? (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus /> Создать команду
              </Button>
            ) : null
          }
        />
      )}

      <Pagination meta={data?.meta} onPageChange={setPage} />

      <TeamFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        team={editing}
        coaches={coaches?.data ?? []}
        defaultSeason={currentSeason()}
        onSaved={async () => {
          setFormOpen(false);
          await queryClient.invalidateQueries({ queryKey: ["teams"] });
          await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        }}
      />

      <RosterDialog id={rosterId} onOpenChange={(open) => !open && setRosterId(null)} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Удалить команду?"
        description={
          deleting
            ? `Команда «${deleting.name}» будет удалена. Игроки останутся в клубе без команды, тренировки и матчи команды удалятся.`
            : undefined
        }
        loading={deleteLoading}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function TeamFormDialog({
  open,
  onOpenChange,
  team,
  coaches,
  defaultSeason,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  team: Team | null;
  coaches: Coach[];
  defaultSeason: string;
  onSaved: () => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TeamForm>({
    resolver: zodResolver(teamSchema),
    defaultValues: {
      name: "",
      category: "ADULT",
      season: defaultSeason,
      color: "#4CC2FF",
      coachId: "",
      ageGroup: "",
    },
  });

  const category = watch("category");
  const coachId = watch("coachId");
  const color = watch("color");

  const key = team?.id ?? "new";
  useEffect(() => {
    reset(
      team
        ? {
            name: team.name,
            category: team.category,
            ageGroup: team.ageGroup ?? "",
            season: team.season,
            color: team.color ?? "#4CC2FF",
            coachId: team.coachId ?? "",
          }
        : {
            name: "",
            category: "ADULT",
            ageGroup: "",
            season: defaultSeason,
            color: "#4CC2FF",
            coachId: "",
          },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, open]);

  async function onSubmit(values: TeamForm) {
    try {
      const payload = {
        ...values,
        coachId: values.coachId || null,
        color: values.color || null,
        ageGroup: values.ageGroup || null,
      };
      if (team) {
        await api(`/teams/${team.id}`, { method: "PATCH", body: payload });
        toast.success("Команда обновлена");
      } else {
        await api("/teams", { method: "POST", body: payload });
        toast.success("Команда создана");
      }
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сохранить команду");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{team ? "Редактирование команды" : "Новая команда"}</DialogTitle>
          <DialogDescription>
            Укажите название, возрастную категорию и назначьте тренера.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Название" htmlFor="team-name" error={errors.name?.message}>
            <Input id="team-name" placeholder="Волки U18" {...register("name")} />
          </FormField>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Категория" error={errors.category?.message}>
              <Select
                value={category}
                onValueChange={(value) => setValue("category", value as TeamForm["category"])}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Категория" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Возрастная группа" htmlFor="ageGroup" error={errors.ageGroup?.message}>
              <Input id="ageGroup" placeholder="2008-2009" {...register("ageGroup")} />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Сезон" htmlFor="season" error={errors.season?.message}>
              <Input id="season" placeholder="2025/26" {...register("season")} />
            </FormField>
            <FormField label="Тренер" error={errors.coachId?.message}>
              <Select
                value={coachId || "none"}
                onValueChange={(value) => setValue("coachId", value === "none" ? "" : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Не назначен" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Не назначен</SelectItem>
                  {coaches.map((coach) => (
                    <SelectItem key={coach.id} value={coach.id}>
                      {coach.firstName} {coach.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <FormField label="Цвет команды" htmlFor="color">
            <div className="flex items-center gap-2">
              <input
                id="color"
                type="color"
                value={color ?? "#4CC2FF"}
                onChange={(event) => setValue("color", event.target.value)}
                className="h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
              />
              <Input value={color ?? ""} onChange={(event) => setValue("color", event.target.value)} className="font-mono" />
            </div>
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {team ? "Сохранить" : "Создать команду"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RosterDialog({ id, onOpenChange }: { id: string | null; onOpenChange: (open: boolean) => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ["team", id],
    queryFn: () => api<TeamDetail>(`/teams/${id}`),
    enabled: Boolean(id),
  });

  return (
    <Dialog open={Boolean(id)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{data?.name ?? "Состав команды"}</DialogTitle>
          <DialogDescription>
            {data
              ? `${data.players.length} игроков · ${data.coach ? `${data.coach.firstName} ${data.coach.lastName}` : "тренер не назначен"} · сезон ${data.season}`
              : "Загрузка состава…"}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-10 rounded-md" />
            ))}
          </div>
        ) : data ? (
          <div className="space-y-4">
            {data.players.length === 0 ? (
              <EmptyState compact icon={<UserRound />} title="В команде пока нет игроков" description="Добавьте игроков в разделе «Игроки» и назначьте команду." />
            ) : (
              <div className="rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Игрок</TableHead>
                      <TableHead>Амплуа</TableHead>
                      <TableHead className="text-right">И</TableHead>
                      <TableHead className="text-right">Г</TableHead>
                      <TableHead className="text-right">П</TableHead>
                      <TableHead className="text-right">О</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.players.map((player) => (
                      <TableRow key={player.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar className="size-7">
                              {player.photoUrl ? <AvatarImage src={player.photoUrl} alt="" /> : null}
                              <AvatarFallback>{initials(player.firstName, player.lastName)}</AvatarFallback>
                            </Avatar>
                            <span className="font-medium">
                              {player.firstName} {player.lastName}
                            </span>
                            <span className="tabular text-[11px] text-ink-dim">#{player.jerseyNumber ?? "—"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-ink-soft">{POSITION_LABELS[player.position]}</TableCell>
                        <TableCell className="tabular text-right">{player.stats.games}</TableCell>
                        <TableCell className="tabular text-right">{player.stats.goals}</TableCell>
                        <TableCell className="tabular text-right">{player.stats.assists}</TableCell>
                        <TableCell className="tabular text-right font-semibold text-primary">
                          {player.stats.goals + player.stats.assists}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-border bg-surface/30 p-3">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-dim">
                  <Trophy className="size-3.5" /> Ближайшие матчи
                </p>
                {data.matches.length === 0 ? (
                  <p className="text-[12px] text-ink-dim">Нет матчей</p>
                ) : (
                  <ul className="space-y-1.5">
                    {data.matches.slice(0, 3).map((match) => (
                      <li key={match.id} className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="truncate">vs {match.opponent}</span>
                        <span className="tabular text-[11px] text-ink-dim">{formatDate(match.startsAt)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-md border border-border bg-surface/30 p-3">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-dim">
                  <CalendarDays className="size-3.5" /> Ближайшие тренировки
                </p>
                {data.trainings.length === 0 ? (
                  <p className="text-[12px] text-ink-dim">Нет тренировок</p>
                ) : (
                  <ul className="space-y-1.5">
                    {data.trainings.slice(0, 3).map((training) => (
                      <li key={training.id} className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="truncate">{training.title}</span>
                        <span className="tabular text-[11px] text-ink-dim">
                          {formatDate(training.startsAt)} {formatTime(training.startsAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border border-border bg-surface/30 px-3 py-2">
              <span className="text-[11.5px] text-ink-dim">Итого по команде</span>
              <span className="flex items-center gap-4 text-[12px]">
                <span>
                  <span className="tabular font-semibold">{data.totals.goals}</span>{" "}
                  <span className="text-ink-dim">голы</span>
                </span>
                <span>
                  <span className="tabular font-semibold">{data.totals.assists}</span>{" "}
                  <span className="text-ink-dim">передачи</span>
                </span>
                <Badge variant="primary">
                  {data.totals.goals + data.totals.assists} очков
                </Badge>
              </span>
            </div>
          </div>
        ) : (
          <EmptyState compact title="Команда не найдена" />
        )}
      </DialogContent>
    </Dialog>
  );
}
