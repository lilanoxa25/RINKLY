import { useEffect } from "react";
import {
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
  type HTMLMotionProps,
} from "framer-motion";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/format";

/**
 * Анимационные примитивы RINKLY. Движение имеет смысл: появление контента,
 * плавное изменение значений, переход между страницами. Все компоненты
 * отключают движение при prefers-reduced-motion.
 */

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** Плавное появление блока при монтаже. */
export function Reveal({
  delay = 0,
  className,
  children,
  ...props
}: { delay?: number; className?: string; children: React.ReactNode } & HTMLMotionProps<"div">) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: EASE_OUT }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/** Плавное изменение числового значения (count-up / count-down). */
export function AnimatedNumber({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const spring = useSpring(value, { stiffness: 120, damping: 24, mass: 0.9 });

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  const text = useTransform(spring, (latest) => formatNumber(Math.round(latest)));

  if (reduce) {
    return <span className={cn("tabular", className)}>{formatNumber(value)}</span>;
  }
  return <motion.span className={cn("tabular", className)}>{text}</motion.span>;
}

/** Переход между страницами: ключ по pathname, плавный вход нового контента. */
export function PageTransition({ pageKey, children }: { pageKey: string; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      key={pageKey}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}
