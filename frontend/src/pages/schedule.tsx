import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ru } from "date-fns/locale";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, buildQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import type { Coach, ListResponse, Team, Training } from "@/types";

const trainingSchema = z.object({
  title: z.string().min(2, "Укажите название"),
  teamId: z.string().min(1, "Выберите команду"),
  coachId: z.string().optional(),
  date: z.string().min(1, "Укажите дату"),
  startTime: z.string().min(1, "Укажите время"),
  endTime: z.string().min(1, "Укажите время окончания"),
  location: z.string().min(2, "Укажите место"),
  focus: z.string().optional(),
  description: z.string().optional(),
});

type TrainingForm = z.infer<typeof trainingSchema>;

type ViewMode = "month" | "week" | "list";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function SchedulePage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("ADMIN", "COACH");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [view, setView] = useState<ViewMode>("month");
  const [cursor, setCursor] = useState(new Date());
  const [teamId, setTeamId] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Training | null>(null);
  const [defaultDate, setDefaultDate] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Training | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const range = useMemo(() => {
    if (view === "week") {
      return {
        from: startOfWeek(cursor, { weekStartsOn: 1 }),
        to: endOfWeek(cursor, { weekStartsOn: 1 }),
      };
    }
    if (view === "month") {
      return {
        from: startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 }),
        to: endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 }),
      };
    }
    return { from: subMonths(startOfMonth(cursor), 1), to: addMonths(endOfMonth(cursor), 2) };
  }, [cursor, view]);

  const { data, isLoading } = useQuery({
    queryKey: ["trainings", { view, from: range.from.toISOString(), to: range.to.toISOString(), teamId }],
    queryFn: () =>
      api<ListResponse<Training>>(
        `/trainings${buildQuery({
          from: range.from.toISOString(),
          to: range.to.toISOString(),
          teamId,
          pageSize: 100,
        })}`,
      ),
  });

  const { data: teams } = useQuery({
    queryKey: ["teams", "options"],
    queryFn: () => api<ListResponse<Team>>("/teams?pageSize=100"),
  });

  const { data: coaches } = useQuery({
    queryKey: ["coaches", "options"],
    queryFn: () => api<ListResponse<Coach>>("/coaches?pageSize=100"),
    enabled: canEdit,
  });

  const trainings = data?.data ?? [];

  const days = useMemo(() => {
    if (view === "week") {
      return eachDayOfInterval({
        start: startOfWeek(cursor, { weekStartsOn: 1 }),
        end: endOfWeek(cursor, { weekStartsOn: 1 }),
      });
    }
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 }),
    });
  }, [cursor, view]);

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api(`/trainings/${deleting.id}`, { method: "DELETE" });
      toast.success("Тренировка удалена");
      setDeleting(null);
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ["trainings"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось удалить тренировку");
    } finally {
      setDeleteLoading(false);
    }
  }

  function move(delta: number) {
    if (view === "week") setCursor((value) => addWeeks(value, delta));
    else setCursor((value) => addMonths(value, delta));
  }

  function openCreate(date?: Date) {
    setEditing(null);
    setDefaultDate(date ? format(date, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"));
    setFormOpen(true);
  }

  const upcoming = [...trainings]
    .filter((training) => new Date(training.startsAt) >= new Date())
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Расписание"
        description="Календарь тренировок клуба: месяц, неделя и списком."
        actions={
          canEdit ? (
            <Button onClick={() => openCreate()}>
              <Plus />
              Тренировка
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon-sm" onClick={() => move(-1)} aria-label="Назад">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>
            Сегодня
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => move(1)} aria-label="Вперёд">
            <ChevronRight />
          </Button>
          <p className="ml-1 font-display text-[16px] font-semibold capitalize">
            {format(cursor, view === "week" ? "d MMMM yyyy" : "LLLL yyyy", { locale: ru })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={teamId || "all"}
            onValueChange={(value) => setTeamId(value === "all" ? "" : value)}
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
          <Tabs value={view} onValueChange={(value) => setView(value as ViewMode)}>
            <TabsList>
              <TabsTrigger value="month">Месяц</TabsTrigger>
              <TabsTrigger value="week">Неделя</TabsTrigger>
              <TabsTrigger value="list">Список</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.12em] text-ink-dim">В периоде</p>
          <p className="tabular mt-1 text-[20px] font-semibold">{trainings.length}</p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.12em] text-ink-dim">Ближайшая</p>
          <p className="mt-1 text-[13px] font-medium">
            {upcoming[0] ? `${formatDate(upcoming[0].startsAt)} · ${formatTime(upcoming[0].startsAt)}` : "Нет"}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.12em] text-ink-dim">Команды</p>
          <p className="tabular mt-1 text-[20px] font-semibold">
            {new Set(trainings.map((training) => training.teamId)).size}
          </p>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-[520px] rounded-lg" />
      ) : (
        <Tabs value={view} onValueChange={(value) => setView(value as ViewMode)}>
          <TabsContent value="month" className="mt-0">
            <MonthGrid
              days={days}
              cursor={cursor}
              trainings={trainings}
              onDayClick={(date) => (canEdit ? openCreate(date) : undefined)}
              onEventClick={setEditing}
            />
          </TabsContent>
          <TabsContent value="week" className="mt-0">
            <WeekView
              days={days}
              trainings={trainings}
              onEventClick={setEditing}
            />
          </TabsContent>
          <TabsContent value="list" className="mt-0">
            {trainings.length === 0 ? (
              <EmptyState
                icon={<CalendarDays />}
                title="Тренировок нет"
                description="В выбранном периоде тренировки не запланированы."
                action={
                  canEdit ? (
                    <Button onClick={() => openCreate()}>
                      <Plus /> Создать тренировку
                    </Button>
                  ) : null
                }
              />
            ) : (
              <div className="overflow-hidden rounded-lg border border-border bg-card">
                <ul className="divide-y divide-border/70">
                  {[...trainings]
                    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
                    .map((training) => (
                      <li key={training.id}>
                        <button
                          type="button"
                          onClick={() => setEditing(training)}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface/50"
                        >
                          <span className="flex w-12 shrink-0 flex-col items-center rounded-md border border-border bg-surface/40 py-1">
                            <span className="text-[9px] uppercase text-ink-dim">
                              {format(new Date(training.startsAt), "MMM", { locale: ru })}
                            </span>
                            <span className="tabular text-[14px] font-semibold">
                              {format(new Date(training.startsAt), "dd")}
                            </span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium">{training.title}</span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-dim">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="size-3" />
                                {formatTime(training.startsAt)}–{formatTime(training.endsAt)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="size-3" />
                                {training.location}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="size-3" />
                                {training.team.name}
                              </span>
                            </span>
                          </span>
                          <Badge variant="outline" className="hidden sm:inline-flex">
                            {training._count?.attendance ?? 0} отм.
                          </Badge>
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      <TrainingFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        training={editing}
        defaultDate={defaultDate}
        teams={teams?.data ?? []}
        coaches={coaches?.data ?? []}
        onSaved={async () => {
          setFormOpen(false);
          setEditing(null);
          await queryClient.invalidateQueries({ queryKey: ["trainings"] });
          await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        }}
      />

      <TrainingDetailsDialog
        training={editing}
        onOpenChange={(open) => !open && setEditing(null)}
        canEdit={canEdit}
        onEdit={() => {
          setFormOpen(true);
        }}
        onDelete={() => editing && setDeleting(editing)}
        onAttendance={() => {
          if (editing) navigate(`/attendance?training=${editing.id}`);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Удалить тренировку?"
        description={deleting ? `«${deleting.title}» будет удалена вместе с отметками посещаемости.` : undefined}
        loading={deleteLoading}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function MonthGrid({
  days,
  cursor,
  trainings,
  onDayClick,
  onEventClick,
}: {
  days: Date[];
  cursor: Date;
  trainings: Training[];
  onDayClick: (date: Date) => void;
  onEventClick: (training: Training) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <div className="min-w-[700px]">
        <div className="grid grid-cols-7 border-b border-border">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="px-2 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim"
            >
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const dayTrainings = trainings
              .filter((training) => isSameDay(new Date(training.startsAt), day))
              .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
            const outside = !isSameMonth(day, cursor);
            return (
              <div
                key={day.toISOString()}
                className={cn(
                  "min-h-[112px] border-b border-r border-border/60 p-1.5 last:border-r-0",
                  outside && "bg-background/40",
                )}
                onDoubleClick={() => onDayClick(day)}
              >
                <div className="mb-1 flex items-center justify-between px-1">
                  <span
                    className={cn(
                      "tabular text-[11px]",
                      outside ? "text-ink-dim/50" : isToday(day) ? "text-primary" : "text-ink-soft",
                      isToday(day) &&
                        "flex size-5 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground",
                    )}
                  >
                    {format(day, "d")}
                  </span>
                  {dayTrainings.length > 0 ? (
                    <span className="tabular text-[9px] text-ink-dim">{dayTrainings.length}</span>
                  ) : null}
                </div>
                <div className="space-y-1">
                  {dayTrainings.slice(0, 2).map((training) => (
                    <button
                      key={training.id}
                      type="button"
                      onClick={() => onEventClick(training)}
                      className="flex w-full items-center gap-1 rounded border-l-2 bg-surface/70 px-1.5 py-1 text-left transition-colors hover:bg-surface-hi"
                      style={{ borderLeftColor: training.team.color ?? "#4CC2FF" }}
                    >
                      <span className="tabular text-[9.5px] text-ink-dim">
                        {formatTime(training.startsAt)}
                      </span>
                      <span className="truncate text-[10.5px]">{training.title}</span>
                    </button>
                  ))}
                  {dayTrainings.length > 2 ? (
                    <p className="pl-1 text-[9.5px] text-ink-dim">+{dayTrainings.length - 2} ещё</p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function WeekView({
  days,
  trainings,
  onEventClick,
}: {
  days: Date[];
  trainings: Training[];
  onEventClick: (training: Training) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <div className="grid min-w-[900px] grid-cols-7">
        {days.map((day) => {
          const items = trainings
            .filter((training) => isSameDay(new Date(training.startsAt), day))
            .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
          return (
            <div key={day.toISOString()} className="min-h-[420px] border-r border-border/60 last:border-r-0">
              <div
                className={cn(
                  "border-b border-border px-2 py-2.5 text-center",
                  isToday(day) && "bg-primary/5",
                )}
              >
                <p className="text-[9.5px] uppercase tracking-[0.14em] text-ink-dim">
                  {format(day, "EEE", { locale: ru })}
                </p>
                <p
                  className={cn(
                    "tabular mt-0.5 text-[15px] font-semibold",
                    isToday(day) ? "text-primary" : "text-foreground",
                  )}
                >
                  {format(day, "d")}
                </p>
              </div>
              <div className="space-y-1.5 p-1.5">
                {items.length === 0 ? (
                  <p className="px-1 pt-2 text-[10px] text-ink-dim/60">—</p>
                ) : (
                  items.map((training) => (
                    <button
                      key={training.id}
                      type="button"
                      onClick={() => onEventClick(training)}
                      className="w-full rounded-md border border-border border-l-2 bg-surface/50 p-2 text-left transition-colors hover:bg-surface-hi"
                      style={{ borderLeftColor: training.team.color ?? "#4CC2FF" }}
                    >
                      <p className="tabular text-[9.5px] text-ink-dim">
                        {formatTime(training.startsAt)}–{formatTime(training.endsAt)}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium leading-tight">{training.title}</p>
                      <p className="mt-1 truncate text-[9.5px] text-ink-dim">{training.team.name}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TrainingFormDialog({
  open,
  onOpenChange,
  training,
  defaultDate,
  teams,
  coaches,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  training: Training | null;
  defaultDate: string | null;
  teams: Team[];
  coaches: Coach[];
  onSaved: () => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TrainingForm>({
    resolver: zodResolver(trainingSchema),
    defaultValues: {
      title: "",
      teamId: "",
      coachId: "",
      date: defaultDate ?? format(new Date(), "yyyy-MM-dd"),
      startTime: "18:00",
      endTime: "19:30",
      location: "",
      focus: "",
      description: "",
    },
  });

  const teamId = watch("teamId");
  const coachId = watch("coachId");

  const key = training?.id ?? defaultDate ?? "new";
  useEffect(() => {
    if (training) {
      const start = new Date(training.startsAt);
      const end = new Date(training.endsAt);
      reset({
        title: training.title,
        teamId: training.teamId,
        coachId: training.coachId ?? "",
        date: format(start, "yyyy-MM-dd"),
        startTime: format(start, "HH:mm"),
        endTime: format(end, "HH:mm"),
        location: training.location,
        focus: training.focus ?? "",
        description: training.description ?? "",
      });
    } else {
      reset({
        title: "",
        teamId: "",
        coachId: "",
        date: defaultDate ?? format(new Date(), "yyyy-MM-dd"),
        startTime: "18:00",
        endTime: "19:30",
        location: "",
        focus: "",
        description: "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, open]);

  async function onSubmit(values: TrainingForm) {
    const startsAt = new Date(`${values.date}T${values.startTime}:00`);
    let endsAt = new Date(`${values.date}T${values.endTime}:00`);
    if (endsAt <= startsAt) endsAt = addDays(endsAt, 1);

    try {
      const payload = {
        title: values.title,
        teamId: values.teamId,
        coachId: values.coachId || null,
        location: values.location,
        focus: values.focus || null,
        description: values.description || null,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      };
      if (training) {
        await api(`/trainings/${training.id}`, { method: "PATCH", body: payload });
        toast.success("Тренировка обновлена");
      } else {
        await api("/trainings", { method: "POST", body: payload });
        toast.success("Тренировка добавлена в расписание");
      }
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сохранить тренировку");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{training ? "Редактирование тренировки" : "Новая тренировка"}</DialogTitle>
          <DialogDescription>Команда, время, место и фокус занятия.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Название" htmlFor="training-title" error={errors.title?.message}>
            <Input id="training-title" placeholder="Ледовая подготовка" {...register("title")} />
          </FormField>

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

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Дата" htmlFor="training-date" error={errors.date?.message}>
              <Input id="training-date" type="date" {...register("date")} />
            </FormField>
            <FormField label="Начало" htmlFor="training-start" error={errors.startTime?.message}>
              <Input id="training-start" type="time" {...register("startTime")} />
            </FormField>
            <FormField label="Окончание" htmlFor="training-end" error={errors.endTime?.message}>
              <Input id="training-end" type="time" {...register("endTime")} />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Место" htmlFor="training-location" error={errors.location?.message}>
              <Input id="training-location" placeholder="Арена «Север»" {...register("location")} />
            </FormField>
            <FormField label="Фокус" htmlFor="training-focus" error={errors.focus?.message}>
              <Input id="training-focus" placeholder="Тактика, спецбригады…" {...register("focus")} />
            </FormField>
          </div>

          <FormField label="Описание" htmlFor="training-description" error={errors.description?.message}>
            <Textarea id="training-description" placeholder="План занятия, упражнения, заметки…" {...register("description")} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {training ? "Сохранить" : "Создать тренировку"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TrainingDetailsDialog({
  training,
  onOpenChange,
  canEdit,
  onEdit,
  onDelete,
  onAttendance,
}: {
  training: Training | null;
  onOpenChange: (open: boolean) => void;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onAttendance: () => void;
}) {
  return (
    <Dialog open={Boolean(training)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{training?.title}</DialogTitle>
          <DialogDescription>{training ? training.team.name : ""}</DialogDescription>
        </DialogHeader>
        {training ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-[12.5px]">
              <Info label="Дата" value={formatDate(training.startsAt)} />
              <Info label="Время" value={`${formatTime(training.startsAt)}–${formatTime(training.endsAt)}`} />
              <Info label="Место" value={training.location} />
              <Info
                label="Тренер"
                value={
                  training.coach ? `${training.coach.firstName} ${training.coach.lastName}` : "Не назначен"
                }
              />
              <Info label="Фокус" value={training.focus ?? "—"} />
              <Info label="Отметки" value={`${training._count?.attendance ?? 0} игроков`} />
            </div>
            {training.description ? (
              <p className="rounded-md border border-border bg-surface/30 p-3 text-[12.5px] leading-relaxed text-ink-soft">
                {training.description}
              </p>
            ) : null}
          </div>
        ) : null}
        <DialogFooter className="flex-wrap">
          {canEdit ? (
            <>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={onDelete}>
                <Trash2 /> Удалить
              </Button>
              <Button variant="outline" size="sm" onClick={onEdit}>
                <Pencil /> Изменить
              </Button>
              <Button size="sm" onClick={onAttendance}>
                <UserCheck /> Посещаемость
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Закрыть
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-surface/30 px-3 py-2">
      <p className="text-[9.5px] uppercase tracking-[0.12em] text-ink-dim">{label}</p>
      <p className="mt-0.5">{value}</p>
    </div>
  );
}
