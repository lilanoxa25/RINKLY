import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Home,
  Pencil,
  Plane,
  Plus,
  Search,
  Trash2,
  Trophy,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { api, ApiError, buildQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatTime, STATUS_LABELS } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ResultPill } from "@/components/shared/result-pill";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  statusVariant,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Pagination } from "@/components/shared/pagination";
import type { ListResponse, Match, Team } from "@/types";

const matchSchema = z.object({
  teamId: z.string().min(1, "Выберите команду"),
  opponent: z.string().min(2, "Укажите соперника"),
  location: z.string().min(2, "Укажите место"),
  date: z.string().min(1, "Укажите дату"),
  time: z.string().min(1, "Укажите время"),
  status: z.enum(["SCHEDULED", "LIVE", "COMPLETED", "CANCELLED"]),
  isHome: z.boolean(),
  homeScore: z.string().optional(),
  awayScore: z.string().optional(),
  overtime: z.boolean(),
  notes: z.string().optional(),
});

type MatchForm = z.infer<typeof matchSchema>;

interface MatchesResponse {
  data: Match[];
  meta: ListResponse<Match>["meta"];
  summary: {
    wins: number;
    losses: number;
    draws: number;
    goalsFor: number;
    goalsAgainst: number;
    played: number;
    winRate: number;
  };
}

export function MatchesPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("ADMIN", "COACH");
  const queryClient = useQueryClient();

  const [status, setStatus] = useState("");
  const [teamId, setTeamId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Match | null>(null);
  const [deleting, setDeleting] = useState<Match | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["matches", { status, teamId, search, page }],
    queryFn: () =>
      api<MatchesResponse>(
        `/matches${buildQuery({ status, teamId, search, page, pageSize: 15, sort: "startsAt" })}`,
      ),
  });

  const { data: teams } = useQuery({
    queryKey: ["teams", "options"],
    queryFn: () => api<ListResponse<Team>>("/teams?pageSize=100"),
  });

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api(`/matches/${deleting.id}`, { method: "DELETE" });
      toast.success("Матч удалён");
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ["matches"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось удалить матч");
    } finally {
      setDeleteLoading(false);
    }
  }

  const summary = data?.summary;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Матчи"
        description="Календарь игр, результаты и статистика выступлений клуба."
        actions={
          canEdit ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus />
              Новый матч
            </Button>
          ) : null
        }
      />

      {summary ? (
        <div className="grid grid-cols-2 divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-3 lg:grid-cols-6 lg:divide-x">
          <SummaryCell label="Игры" value={summary.played} />
          <SummaryCell label="Победы" value={summary.wins} tone="success" />
          <SummaryCell label="Ничьи" value={summary.draws} tone="warning" />
          <SummaryCell label="Поражения" value={summary.losses} tone="danger" />
          <SummaryCell label="Забито / пропущено" value={`${summary.goalsFor}:${summary.goalsAgainst}`} />
          <SummaryCell label="% побед" value={`${summary.winRate}%`} tone="primary" />
        </div>
      ) : null}

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-dim" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Поиск соперника…"
            className="pl-8"
            aria-label="Поиск матчей"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={status || "all"}
            onValueChange={(value) => {
              setStatus(value === "all" ? "" : value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Все матчи" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все статусы</SelectItem>
              <SelectItem value="SCHEDULED">Запланированные</SelectItem>
              <SelectItem value="COMPLETED">Завершённые</SelectItem>
              <SelectItem value="LIVE">Идут</SelectItem>
              <SelectItem value="CANCELLED">Отменённые</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={teamId || "all"}
            onValueChange={(value) => {
              setTeamId(value === "all" ? "" : value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Все команды" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все команды</SelectItem>
              {(teams?.data ?? []).map((team) => (
                <SelectItem key={team.id} value={team.id}>
                  {team.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1">
            <Button
              variant={status === "SCHEDULED" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => {
                setStatus(status === "SCHEDULED" ? "" : "SCHEDULED");
                setPage(1);
              }}
            >
              Впереди
            </Button>
            <Button
              variant={status === "COMPLETED" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => {
                setStatus(status === "COMPLETED" ? "" : "COMPLETED");
                setPage(1);
              }}
            >
              Результаты
            </Button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-80 rounded-lg" />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={<Trophy />}
          title="Матчи не найдены"
          description="Измените фильтры или добавьте новый матч в календарь."
          action={
            canEdit ? (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus /> Добавить матч
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Команда</TableHead>
                <TableHead>Соперник</TableHead>
                <TableHead className="hidden md:table-cell">Место</TableHead>
                <TableHead className="text-center">Счёт</TableHead>
                <TableHead className="text-center">Итог</TableHead>
                <TableHead className="hidden sm:table-cell">Статус</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((match) => {
                const ours = match.isHome ? match.homeScore : match.awayScore;
                const theirs = match.isHome ? match.awayScore : match.homeScore;
                return (
                  <TableRow key={match.id}>
                    <TableCell>
                      <p className="text-[12.5px] font-medium">{formatDate(match.startsAt)}</p>
                      <p className="tabular text-[10.5px] text-ink-dim">{formatTime(match.startsAt)}</p>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-soft">
                        <span
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: match.team.color ?? "#4CC2FF" }}
                        />
                        {match.team.name}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {match.isHome ? (
                          <Home className="size-3 text-ink-dim" aria-label="Дома" />
                        ) : (
                          <Plane className="size-3 text-ink-dim" aria-label="В гостях" />
                        )}
                        <span className="font-medium">{match.opponent}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden max-w-[200px] truncate text-[12px] text-ink-soft md:table-cell">
                      {match.location}
                    </TableCell>
                    <TableCell className="tabular text-center text-[13px] font-semibold">
                      {match.status === "SCHEDULED" ? (
                        <span className="text-ink-dim">—</span>
                      ) : (
                        <span>
                          {ours}
                          <span className="mx-1 text-ink-dim">:</span>
                          {theirs}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <ResultPill outcome={match.outcome} overtime={match.overtime} />
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant={statusVariant(match.status)}>
                        {match.status === "LIVE" ? (
                          <span className="live-dot size-1.5 rounded-full bg-current" aria-hidden />
                        ) : null}
                        {STATUS_LABELS[match.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {canEdit ? (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Редактировать матч"
                            onClick={() => {
                              setEditing(match);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive"
                            aria-label="Удалить матч"
                            onClick={() => setDeleting(match)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <div className="px-3 pb-3">
            <Pagination meta={data.meta} onPageChange={setPage} />
          </div>
        </div>
      )}

      <MatchFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        match={editing}
        teams={teams?.data ?? []}
        onSaved={async () => {
          setFormOpen(false);
          await queryClient.invalidateQueries({ queryKey: ["matches"] });
          await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Удалить матч?"
        description={
          deleting
            ? `Матч с «${deleting.opponent}» будет удалён. Связанная статистика матча удаляется, сезонные показатели игроков пересчитываются автоматически.`
            : undefined
        }
        loading={deleteLoading}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function SummaryCell({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "success" | "warning" | "danger" | "primary";
}) {
  const toneClass =
    tone === "success"
      ? "text-success"
      : tone === "warning"
        ? "text-warning"
        : tone === "danger"
          ? "text-destructive"
          : tone === "primary"
            ? "text-primary"
            : "";
  return (
    <div className="border-b border-border p-3.5 last:border-b-0 lg:border-b-0">
      <p className="text-[9.5px] uppercase tracking-[0.12em] text-ink-dim">{label}</p>
      <p className={cn("tabular mt-1 text-[19px] font-semibold", toneClass)}>{value}</p>
    </div>
  );
}

function MatchFormDialog({
  open,
  onOpenChange,
  match,
  teams,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  match: Match | null;
  teams: Team[];
  onSaved: () => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MatchForm>({
    resolver: zodResolver(matchSchema),
    defaultValues: {
      teamId: "",
      opponent: "",
      location: "",
      date: "",
      time: "19:00",
      status: "SCHEDULED",
      isHome: true,
      homeScore: "0",
      awayScore: "0",
      notes: "",
    },
  });

  const teamId = watch("teamId");
  const status = watch("status");
  const isHome = watch("isHome");
  const overtime = watch("overtime");
  const key = match?.id ?? "new";

  useEffect(() => {
    if (match) {
      reset({
        teamId: match.teamId,
        opponent: match.opponent,
        location: match.location,
        date: format(new Date(match.startsAt), "yyyy-MM-dd"),
        time: formatTime(match.startsAt),
        status: match.status,
        isHome: match.isHome,
        homeScore: String(match.isHome ? match.homeScore : match.awayScore),
        awayScore: String(match.isHome ? match.awayScore : match.homeScore),
        overtime: match.overtime ?? false,
        notes: match.notes ?? "",
      });
    } else {
      reset({
        teamId: "",
        opponent: "",
        location: "",
        date: format(new Date(), "yyyy-MM-dd"),
        time: "19:00",
        status: "SCHEDULED",
        isHome: true,
        homeScore: "0",
        awayScore: "0",
        overtime: false,
        notes: "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, open]);

  async function onSubmit(values: MatchForm) {
    const startsAt = new Date(`${values.date}T${values.time}:00`);
    const ourScore = Number(values.homeScore || 0);
    const opponentScore = Number(values.awayScore || 0);
    try {
      const payload = {
        teamId: values.teamId,
        opponent: values.opponent,
        location: values.location,
        startsAt: startsAt.toISOString(),
        status: values.status,
        isHome: values.isHome,
        // The form is score-neutral: convert "our/opponent" to home/away.
        homeScore: values.isHome ? ourScore : opponentScore,
        awayScore: values.isHome ? opponentScore : ourScore,
        overtime: values.overtime,
        notes: values.notes || null,
      };
      if (match) {
        await api(`/matches/${match.id}`, { method: "PATCH", body: payload });
        toast.success("Матч обновлён");
      } else {
        await api("/matches", { method: "POST", body: payload });
        toast.success("Матч добавлен");
      }
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сохранить матч");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{match ? "Редактирование матча" : "Новый матч"}</DialogTitle>
          <DialogDescription>Соперник, время, площадка и счёт.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Команда" error={errors.teamId?.message}>
              <Select value={teamId} onValueChange={(value) => setValue("teamId", value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Выберите команду" />
                </SelectTrigger>
                <SelectContent>
                  {teams.map((team) => (
                    <SelectItem key={team.id} value={team.id}>
                      {team.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Соперник" htmlFor="opponent" error={errors.opponent?.message}>
              <Input id="opponent" placeholder="Динамо-Юниор" {...register("opponent")} />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Дата" htmlFor="match-date" error={errors.date?.message}>
              <Input id="match-date" type="date" {...register("date")} />
            </FormField>
            <FormField label="Время" htmlFor="match-time" error={errors.time?.message}>
              <Input id="match-time" type="time" {...register("time")} />
            </FormField>
          </div>

          <FormField label="Место" htmlFor="match-location" error={errors.location?.message}>
            <Input id="match-location" placeholder="Арена «Север»" {...register("location")} />
          </FormField>

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Статус" error={errors.status?.message}>
              <Select value={status} onValueChange={(value) => setValue("status", value as MatchForm["status"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SCHEDULED">Запланирован</SelectItem>
                  <SelectItem value="LIVE">Идёт</SelectItem>
                  <SelectItem value="COMPLETED">Завершён</SelectItem>
                  <SelectItem value="CANCELLED">Отменён</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Хозяева" htmlFor="isHome">
              <div className="flex h-9 items-center gap-2 rounded-md border border-input px-3">
                <Switch
                  id="isHome"
                  checked={isHome}
                  onCheckedChange={(checked) => setValue("isHome", checked)}
                />
                <span className="text-[12px] text-ink-soft">{isHome ? "Дома" : "В гостях"}</span>
              </div>
            </FormField>
            <FormField
              label="Овертайм"
              htmlFor="overtime"
              hint={status === "COMPLETED" && overtime ? "Поражение в ОТ даёт 1 очко" : undefined}
            >
              <div
                className={cn(
                  "flex h-9 items-center gap-2 rounded-md border border-input px-3",
                  status !== "COMPLETED" && "opacity-50",
                )}
              >
                <Switch
                  id="overtime"
                  disabled={status !== "COMPLETED"}
                  checked={overtime}
                  onCheckedChange={(checked) => setValue("overtime", checked)}
                />
                <span className="text-[12px] text-ink-soft">
                  {overtime ? "ОТ/буллиты" : "Основное время"}
                </span>
              </div>
            </FormField>
            <div className="grid grid-cols-2 gap-2 sm:col-span-3">
              <FormField label="Наш счёт" htmlFor="homeScore">
                <Input id="homeScore" type="number" min={0} {...register("homeScore")} />
              </FormField>
              <FormField label="Соперник" htmlFor="awayScore">
                <Input id="awayScore" type="number" min={0} {...register("awayScore")} />
              </FormField>
            </div>
          </div>

          <p className="rounded-md border border-border bg-surface/30 px-3 py-2 text-[11px] text-ink-dim">
            Счёт указывается нейтрально: «наш» и «соперника». Победа определяется автоматически
            с учётом поля «Хозяева». При сохранении результата статистика команды и игроков
            пересчитывается автоматически — повторное сохранение не задваивает очки.
          </p>

          <FormField label="Заметки" htmlFor="match-notes" error={errors.notes?.message}>
            <Textarea id="match-notes" placeholder="Турнир, комментарии, ссылка на протокол…" {...register("notes")} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {match ? "Сохранить" : "Добавить матч"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
