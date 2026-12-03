import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarRange,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Table2,
  Users,
  UserCheck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, buildQuery, downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { format, startOfMonth } from "date-fns";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import type { ListResponse, Team } from "@/types";

type ReportType = "players" | "matches" | "attendance" | "finance";

interface ReportCard {
  type: ReportType;
  title: string;
  description: string;
  icon: typeof Users;
  contents: string[];
  financeOnly?: boolean;
  periodRelevant: boolean;
}

const REPORTS: ReportCard[] = [
  {
    type: "players",
    title: "Игроки и статистика",
    description: "Полная картотека состава с показателями сезона.",
    icon: Users,
    contents: ["Фамилия и имя", "Команда и амплуа", "Игровой номер", "Матчи, голы, передачи", "Очки и штрафные минуты"],
    periodRelevant: false,
  },
  {
    type: "matches",
    title: "Матчи и результаты",
    description: "Календарь игр с итоговыми счётом и статусом.",
    icon: CalendarRange,
    contents: ["Дата и команда", "Соперник и площадка", "Наш счёт и счёт соперника", "Результат матча", "Статус"],
    periodRelevant: true,
  },
  {
    type: "attendance",
    title: "Посещаемость",
    description: "Все отметки по тренировкам с комментариями.",
    icon: UserCheck,
    contents: ["Дата и тренировка", "Игрок и команда", "Статус отметки", "Комментарий тренера"],
    periodRelevant: true,
  },
  {
    type: "finance",
    title: "Финансовые операции",
    description: "Журнал поступлений и расходов клуба.",
    icon: Wallet,
    contents: ["Дата операции", "Тип и категория", "Сумма", "Описание"],
    financeOnly: true,
    periodRelevant: true,
  },
];

export function ReportsPage() {
  const { role } = useAuth();
  const canFinance = role === "OWNER" || role === "ADMIN";

  const [season, setSeason] = useState(() => {
    const now = new Date();
    const start = now.getMonth() + 1 >= 7 ? now.getFullYear() : now.getFullYear() - 1;
    return `${start}/${String(start + 1).slice(2)}`;
  });
  const [teamId, setTeamId] = useState("");
  const [from, setFrom] = useState(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [loadingType, setLoadingType] = useState<ReportType | null>(null);

  const { data: teams } = useQuery({
    queryKey: ["teams", "options"],
    queryFn: () => api<ListResponse<Team>>("/teams?pageSize=100"),
  });

  async function download(type: ReportType) {
    setLoadingType(type);
    try {
      const query = buildQuery({
        type,
        season,
        teamId,
        from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
        to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
      });
      await downloadFile(`/reports/export${query}`);
      toast.success("Отчёт скачан");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сформировать отчёт");
    } finally {
      setLoadingType(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Экспорт данных"
        title="Отчёты"
        description="Выгрузки CSV для бухгалтерии, тренерского штаба и руководства клуба. Файлы открываются в Excel и Google Sheets."
        actions={
          <Badge variant="outline" className="gap-1.5">
            <FileSpreadsheet className="size-3.5" /> UTF-8 CSV
          </Badge>
        }
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Table2 className="size-4 text-primary" />
            Параметры выгрузки
          </CardTitle>
          <CardDescription>
            Для отчёта по игрокам используется сезон, для остальных — период и команда.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Сезон" htmlFor="report-season">
              <Input
                id="report-season"
                value={season}
                onChange={(event) => setSeason(event.target.value)}
                placeholder="2025/26"
              />
            </FormField>
            <FormField label="Команда">
              <Select value={teamId || "all"} onValueChange={(value) => setTeamId(value === "all" ? "" : value)}>
                <SelectTrigger>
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
            </FormField>
            <FormField label="С даты" htmlFor="report-from">
              <Input id="report-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </FormField>
            <FormField label="По дату" htmlFor="report-to">
              <Input id="report-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </FormField>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {REPORTS.map((report) => {
          const locked = report.financeOnly && !canFinance;
          return (
            <Card key={report.type} className="flex flex-col">
              <CardHeader className="flex-row items-start gap-3 space-y-0">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-primary">
                  <report.icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <CardTitle className="flex items-center gap-2">
                    {report.title}
                    {locked ? <Lock className="size-3.5 text-ink-dim" /> : null}
                  </CardTitle>
                  <CardDescription className="mt-1">{report.description}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                    Что внутри
                  </p>
                  <ul className="grid gap-1.5">
                    {report.contents.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-[12px] text-ink-soft">
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success/80" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  {report.periodRelevant ? (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface/40 px-2 py-1 text-[10.5px] text-ink-dim">
                      <CalendarRange className="size-3" />
                      Учитывает выбранный период
                    </p>
                  ) : (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface/40 px-2 py-1 text-[10.5px] text-ink-dim">
                      <FileText className="size-3" />
                      Учитывает выбранный сезон
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  {locked ? (
                    <p className="text-[11px] text-ink-dim">Доступно владельцу и администратору</p>
                  ) : (
                    <p className="text-[10.5px] text-ink-dim">CSV · разделитель «;»</p>
                  )}
                  <Button
                    variant={locked ? "outline" : "secondary"}
                    size="sm"
                    disabled={locked}
                    loading={loadingType === report.type}
                    onClick={() => void download(report.type)}
                  >
                    <Download />
                    Скачать
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Как формируются отчёты</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Данные клуба",
              text: "Выгружаются только записи текущего клуба. Чужие данные недоступны на уровне API.",
            },
            {
              title: "Актуальность",
              text: "Отчёт формируется в момент скачивания по текущим данным базы, без кэша.",
            },
            {
              title: "Excel и Sheets",
              text: "CSV в UTF-8 с BOM и точкой с запятой корректно открывается в русской локали.",
            },
          ].map((item) => (
            <div key={item.title} className="rounded-md border border-border bg-surface/30 p-3">
              <p className="text-[12px] font-medium">{item.title}</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{item.text}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
