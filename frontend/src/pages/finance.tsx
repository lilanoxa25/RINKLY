import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Landmark,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { api, ApiError, buildQuery, downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
  Textarea,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Pagination } from "@/components/shared/pagination";
import { ChartCard } from "@/components/shared/chart-card";
import type { FinanceOverview, PaginationMeta, Transaction, TransactionType } from "@/types";

const CATEGORY_SUGGESTIONS = [
  "Членские взносы",
  "Спонсорство",
  "Продажа билетов",
  "Аренда льда",
  "Зарплата тренеров",
  "Экипировка",
  "Турнирные взносы",
  "Транспорт",
  "Медицина",
  "Прочее",
];

const transactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.string().min(2, "Укажите категорию"),
  amount: z.string().min(1, "Введите сумму"),
  occurredAt: z.string().min(1, "Укажите дату"),
  description: z.string().optional(),
});

type TransactionForm = z.infer<typeof transactionSchema>;

interface TransactionsResponse {
  data: Transaction[];
  meta: PaginationMeta;
  summary: { income: number; expense: number; balance: number };
}

export function FinancePage() {
  const { role } = useAuth();
  const queryClient = useQueryClient();

  const [type, setType] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const allowed = role === "OWNER" || role === "ADMIN";

  const { data: overview, isLoading } = useQuery({
    queryKey: ["finance", "overview"],
    queryFn: () => api<FinanceOverview>("/finance/overview"),
    enabled: allowed,
  });

  const { data: transactions, isLoading: transactionsLoading } = useQuery({
    queryKey: ["finance", "transactions", { type, category, search, page }],
    queryFn: () =>
      api<TransactionsResponse>(
        `/finance${buildQuery({ type, category, search, page, pageSize: 12 })}`,
      ),
    enabled: allowed,
  });

  const categories = useMemo(
    () => Array.from(new Set(overview?.categories.map((row) => row.category) ?? [])).sort(),
    [overview],
  );

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api(`/finance/${deleting.id}`, { method: "DELETE" });
      toast.success("Операция удалена");
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ["finance"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось удалить операцию");
    } finally {
      setDeleteLoading(false);
    }
  }

  async function exportCsv() {
    try {
      await downloadFile("/reports/export?type=finance");
      toast.success("CSV-отчёт по финансам скачан");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось скачать отчёт");
    }
  }

  if (!allowed) {
    return (
      <EmptyState
        icon={<Wallet />}
        title="Финансы доступны администраторам"
        description="Раздел содержит чувствительные данные клуба. Запросите доступ у владельца или администратора."
      />
    );
  }

  const margin =
    overview && overview.income > 0
      ? Math.round(((overview.income - overview.expense) / overview.income) * 100)
      : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Финансы"
        description="Поступления, расходы и баланс клуба. Все операции фиксируются в журнале."
        actions={
          <>
            <Button variant="outline" onClick={() => void exportCsv()}>
              <Download />
              CSV
            </Button>
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus />
              Операция
            </Button>
          </>
        }
      />

      {isLoading || !overview ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-24 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-lg" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Баланс клуба"
              value={formatMoney(overview.balance)}
              hint="все операции"
              icon={<Landmark />}
              accent={overview.balance >= 0 ? "primary" : "danger"}
            />
            <StatCard
              label="Поступления"
              value={formatMoney(overview.income)}
              hint="всего"
              icon={<ArrowDownLeft />}
              accent="success"
            />
            <StatCard
              label="Расходы"
              value={formatMoney(overview.expense)}
              hint="всего"
              icon={<ArrowUpRight />}
              accent="danger"
            />
            <StatCard
              label="Маржинальность"
              value={`${margin}%`}
              hint="доход − расход"
              icon={<Wallet />}
              accent={margin >= 0 ? "success" : "warning"}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
            <ChartCard
              title="Движение средств"
              description="Поступления и расходы за последние 6 месяцев"
              action={
                <div className="flex items-center gap-3 text-[10.5px] text-ink-dim">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-success" /> Доход
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-destructive" /> Расход
                  </span>
                </div>
              }
            >
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.monthly} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid stroke="hsl(212 24% 16%)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "hsl(212 14% 48%)", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      dy={6}
                    />
                    <YAxis
                      tick={{ fill: "hsl(212 14% 48%)", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                      tickFormatter={(value: number) =>
                        value >= 1000 ? `${Math.round(value / 1000)}к` : String(value)
                      }
                    />
                    <Tooltip
                      cursor={{ fill: "hsl(212 26% 13% / 0.5)" }}
                      contentStyle={{
                        background: "hsl(212 32% 9%)",
                        border: "1px solid hsl(212 24% 16%)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      labelStyle={{ color: "hsl(210 45% 94%)" }}
                      formatter={(value: number, name) => [formatMoney(value), name]}
                    />
                    <Legend wrapperStyle={{ display: "none" }} />
                    <Bar dataKey="income" name="Доход" fill="#4ADE80" radius={[3, 3, 0, 0]} maxBarSize={20} />
                    <Bar dataKey="expense" name="Расход" fill="#F87171" radius={[3, 3, 0, 0]} maxBarSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Структура операций</CardTitle>
                <p className="text-[11.5px] text-ink-dim">По категориям за всё время</p>
              </CardHeader>
              <CardContent className="space-y-2.5 pt-1">
                {overview.categories.length === 0 ? (
                  <p className="text-[12px] text-ink-dim">Операций пока нет</p>
                ) : (
                  overview.categories
                    .slice()
                    .sort((a, b) => b.amount - a.amount)
                    .slice(0, 7)
                    .map((row) => {
                      const total = overview.categories.reduce((sum, item) => sum + item.amount, 0);
                      const share = total > 0 ? Math.round((row.amount / total) * 100) : 0;
                      return (
                        <div key={`${row.category}-${row.type}`} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11.5px]">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={cn(
                                  "size-1.5 shrink-0 rounded-full",
                                  row.type === "INCOME" ? "bg-success" : "bg-destructive",
                                )}
                              />
                              <span className="truncate">{row.category}</span>
                            </span>
                            <span className="tabular shrink-0 text-ink-soft">{formatMoney(row.amount)}</span>
                          </div>
                          <div className="h-1 overflow-hidden rounded-full bg-secondary">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                row.type === "INCOME" ? "bg-success" : "bg-destructive",
                              )}
                              style={{ width: `${Math.max(share, 3)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="gap-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Журнал операций</CardTitle>
                  <p className="mt-0.5 text-[11.5px] text-ink-dim">
                    {transactions?.meta.total ?? 0} операций · показан фильтр
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-dim" />
                    <Input
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setPage(1);
                      }}
                      placeholder="Поиск по описанию…"
                      className="w-full pl-8 sm:w-52"
                      aria-label="Поиск операций"
                    />
                  </div>
                  <Select
                    value={type || "all"}
                    onValueChange={(value) => {
                      setType(value === "all" ? "" : value);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="w-36">
                      <SelectValue placeholder="Тип" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Все типы</SelectItem>
                      <SelectItem value="INCOME">Поступления</SelectItem>
                      <SelectItem value="EXPENSE">Расходы</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={category || "all"}
                    onValueChange={(value) => {
                      setCategory(value === "all" ? "" : value);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Категория" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Все категории</SelectItem>
                      {categories.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {transactionsLoading ? (
                <div className="space-y-2 px-4 pb-4">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 rounded-md" />
                  ))}
                </div>
              ) : !transactions || transactions.data.length === 0 ? (
                <div className="px-4 pb-4">
                  <EmptyState
                    compact
                    icon={<Wallet />}
                    title="Операций не найдено"
                    description="Измените фильтры или добавьте первую операцию."
                  />
                </div>
              ) : (
                <>
                  <div className="border-t border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Дата</TableHead>
                          <TableHead>Категория</TableHead>
                          <TableHead className="hidden md:table-cell">Описание</TableHead>
                          <TableHead className="hidden sm:table-cell">Тип</TableHead>
                          <TableHead className="text-right">Сумма</TableHead>
                          <TableHead className="w-10" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {transactions.data.map((transaction) => (
                          <TableRow key={transaction.id}>
                            <TableCell className="whitespace-nowrap text-[12px] text-ink-soft">
                              {formatDate(transaction.occurredAt)}
                            </TableCell>
                            <TableCell>
                              <span className="text-[12.5px] font-medium">{transaction.category}</span>
                            </TableCell>
                            <TableCell className="hidden max-w-[260px] truncate text-[12px] text-ink-soft md:table-cell">
                              {transaction.description ?? "—"}
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <Badge variant={transaction.type === "INCOME" ? "success" : "danger"}>
                                {transaction.type === "INCOME" ? "Доход" : "Расход"}
                              </Badge>
                            </TableCell>
                            <TableCell
                              className={cn(
                                "tabular text-right font-semibold",
                                transaction.type === "INCOME" ? "text-success" : "text-foreground",
                              )}
                            >
                              {transaction.type === "INCOME" ? "+" : "−"}
                              {formatNumber(transaction.amount)} ₽
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon-sm" aria-label="Действия с операцией">
                                    <MoreHorizontal />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setEditing(transaction);
                                      setFormOpen(true);
                                    }}
                                  >
                                    <Pencil /> Редактировать
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="text-destructive"
                                    onClick={() => setDeleting(transaction)}
                                  >
                                    <Trash2 /> Удалить
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="flex flex-col gap-2 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3 text-[11.5px]">
                      <span className="text-success">+{formatMoney(transactions.summary.income)}</span>
                      <span className="text-destructive">−{formatMoney(transactions.summary.expense)}</span>
                      <span className="text-ink-dim">
                        баланс {formatMoney(transactions.summary.balance, true)}
                      </span>
                    </div>
                    <Pagination meta={transactions.meta} onPageChange={setPage} />
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <TransactionDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        transaction={editing}
        onSaved={async () => {
          setFormOpen(false);
          setEditing(null);
          await queryClient.invalidateQueries({ queryKey: ["finance"] });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Удалить операцию?"
        description={
          deleting
            ? `Операция «${deleting.category}» на ${formatMoney(deleting.amount)} будет удалена из журнала.`
            : undefined
        }
        loading={deleteLoading}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function TransactionDialog({
  open,
  onOpenChange,
  transaction,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: Transaction | null;
  onSaved: () => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TransactionForm>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: "EXPENSE",
      category: "",
      amount: "",
      occurredAt: format(new Date(), "yyyy-MM-dd"),
      description: "",
    },
  });

  const type = watch("type");
  const key = transaction?.id ?? "new";

  useEffect(() => {
    if (transaction) {
      reset({
        type: transaction.type,
        category: transaction.category,
        amount: String(transaction.amount),
        occurredAt: format(parseISO(transaction.occurredAt), "yyyy-MM-dd"),
        description: transaction.description ?? "",
      });
    } else {
      reset({
        type: "EXPENSE",
        category: "",
        amount: "",
        occurredAt: format(new Date(), "yyyy-MM-dd"),
        description: "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, open]);

  async function onSubmit(values: TransactionForm) {
    const amount = Number(values.amount.replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Сумма должна быть больше нуля");
      return;
    }
    try {
      const payload = {
        type: values.type,
        category: values.category,
        amount,
        description: values.description || null,
        occurredAt: new Date(`${values.occurredAt}T12:00:00`).toISOString(),
      };
      if (transaction) {
        await api(`/finance/${transaction.id}`, { method: "PATCH", body: payload });
        toast.success("Операция обновлена");
      } else {
        await api("/finance", { method: "POST", body: payload });
        toast.success("Операция добавлена");
      }
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сохранить операцию");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{transaction ? "Редактирование операции" : "Новая операция"}</DialogTitle>
          <DialogDescription>
            Поступление или расход клуба. Категория влияет на структуру финансовой аналитики.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Тип" error={errors.type?.message}>
              <Select value={type} onValueChange={(value) => setValue("type", value as TransactionType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INCOME">Поступление</SelectItem>
                  <SelectItem value="EXPENSE">Расход</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Дата" htmlFor="occurredAt" error={errors.occurredAt?.message}>
              <Input id="occurredAt" type="date" {...register("occurredAt")} />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Сумма, ₽" htmlFor="amount" error={errors.amount?.message}>
              <Input
                id="amount"
                type="text"
                inputMode="decimal"
                placeholder="25 000"
                {...register("amount")}
              />
            </FormField>
            <FormField label="Категория" htmlFor="category" error={errors.category?.message}>
              <Input
                id="category"
                list="finance-category-suggestions"
                placeholder="Аренда льда"
                {...register("category")}
              />
              <datalist id="finance-category-suggestions">
                {CATEGORY_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </FormField>
          </div>

          <FormField label="Описание" htmlFor="description" error={errors.description?.message}>
            <Textarea
              id="description"
              placeholder="Назначение платежа, контрагент, комментарий…"
              {...register("description")}
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {transaction ? "Сохранить" : "Добавить операцию"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
