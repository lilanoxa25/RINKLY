import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Snowflake } from "lucide-react";
import { RinklyLogo, RinklyMark } from "@/components/brand/logo";

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="sheen relative hidden overflow-hidden border-r border-border bg-[#070B10] lg:flex lg:flex-col">
        <div className="rink-pattern absolute inset-0 opacity-70" aria-hidden />
        <div className="absolute inset-x-0 top-0 h-px ice-line" aria-hidden />

        <div className="relative flex items-center justify-between px-10 pt-8">
          <Link to="/" aria-label="RINKLY">
            <RinklyLogo subtitle="Hockey Club OS" />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/70 px-2.5 py-1 text-[10.5px] uppercase tracking-[0.16em] text-ink-dim">
            <Snowflake className="size-3 text-primary" />
            Premium sports tech
          </span>
        </div>

        <div className="relative flex flex-1 flex-col justify-center px-10 pb-10">
          <div className="max-w-[480px]">
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary/80">
              Единая операционная система клуба
            </p>
            <h1 className="font-display text-[42px] font-semibold leading-[1.05] tracking-tight text-balance">
              Весь хоккейный клуб —<br />
              <span className="text-primary">в одном ринке.</span>
            </h1>
            <p className="mt-4 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
              Игроки, команды, тренировки, матчи, статистика, посещаемость и финансы —
              в одном рабочем пространстве для владельцев, администраторов и тренеров.
            </p>
          </div>

          <div className="mt-10 grid max-w-[520px] grid-cols-3 divide-x divide-border overflow-hidden rounded-lg border border-border bg-card/70">
            {[
              { value: "40+", label: "игроков в системе" },
              { value: "8", label: "недель аналитики" },
              { value: "1", label: "источник правды" },
            ].map((item) => (
              <div key={item.label} className="px-4 py-3.5">
                <p className="tabular text-[24px] font-semibold leading-none text-foreground">
                  {item.value}
                </p>
                <p className="mt-1.5 text-[10.5px] uppercase leading-tight tracking-[0.12em] text-ink-dim">
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex items-center gap-3 border-l-2 border-primary/50 pl-4">
            <p className="max-w-sm text-[12.5px] leading-relaxed text-ink-soft">
              «RINKLY заменил нам пять таблиц и три чата. Тренеры отмечают посещаемость
              за минуту, а я вижу баланс клуба без звонков бухгалтеру».
            </p>
          </div>
          <p className="mt-3 pl-4 text-[11px] text-ink-dim">
            Артём Соколов · владелец «Северные Волки»
          </p>
        </div>

        <div className="relative flex items-center justify-between border-t border-border/70 px-10 py-5 text-[10.5px] text-ink-dim">
          <span>© {new Date().getFullYear()} RINKLY</span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3 text-success" />
            Данные клуба изолированы
          </span>
        </div>
      </aside>

      <main className="relative flex min-h-screen flex-col bg-background">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4 lg:hidden">
          <Link to="/" aria-label="RINKLY">
            <RinklyLogo subtitle="Hockey Club OS" />
          </Link>
          <RinklyMark className="size-6 text-primary/40" />
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-[400px] animate-fade-in">
            <h2 className="font-display text-[27px] font-semibold leading-tight tracking-tight">
              {title}
            </h2>
            <p className="mt-1.5 text-[13px] text-muted-foreground">{subtitle}</p>
            <div className="mt-7">{children}</div>
            {footer ? <div className="mt-6 text-[12.5px] text-ink-dim">{footer}</div> : null}
          </div>
        </div>

        <p className="px-5 pb-6 text-center text-[10.5px] text-ink-dim">
          RINKLY · Hockey Club Operating System
        </p>
      </main>
    </div>
  );
}
