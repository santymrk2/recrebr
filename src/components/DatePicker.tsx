"use client";

import { useEffect, useId, useRef, useState } from "react";
import { addDays, addMonths, formatLongDay, formatMonth, monthWeeks, todayLocal, weekday } from "@/lib/calendar";
import { formatDay } from "@/lib/format";
import styles from "./DatePicker.module.css";

const weekdays = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

type Props = {
  label: string;
  /** yyyy-mm-dd, o vacío. */
  value: string;
  onChange: (date: string) => void;
  /** Primer día que se puede elegir. */
  min: string;
  disabled?: boolean;
  /** Clase del campo, para que se vea como los demás del formulario. */
  className?: string;
};

export function DatePicker({ label, value, onChange, min, disabled, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  // El día donde está el teclado. También define qué mes se ve.
  const [active, setActive] = useState(min);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const focusDay = useRef(false);
  const id = useId();
  const today = todayLocal();
  const isFirstMonth = active.slice(0, 7) <= min.slice(0, 7);

  // Las flechas del encabezado cambian el mes sin sacar el foco del botón.
  useEffect(() => {
    if (!open || !focusDay.current) return;
    focusDay.current = false;
    popover.current?.querySelector<HTMLElement>('[data-day][tabindex="0"]')?.focus({ preventScroll: true });
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    popover.current?.scrollIntoView({ block: "nearest" });
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const goTo = (date: string) => setActive(date < min ? min : date);

  const show = () => {
    focusDay.current = true;
    goTo(value || min);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  const onGridKeyDown = (e: React.KeyboardEvent) => {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(active, -1),
      ArrowRight: () => addDays(active, 1),
      ArrowUp: () => addDays(active, -7),
      ArrowDown: () => addDays(active, 7),
      Home: () => addDays(active, -weekday(active)),
      End: () => addDays(active, 6 - weekday(active)),
      PageUp: () => addMonths(active, -1),
      PageDown: () => addMonths(active, 1),
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    const next = move();
    if (next < min && active === min) return;
    focusDay.current = true;
    goTo(next);
  };

  return (
    <div
      ref={root}
      className={styles.picker}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.preventDefault();
        close();
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={`${className} ${styles.trigger}`}
        aria-label={value ? `${label}: ${formatLongDay(value)}` : label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
      >
        {value ? formatDay(value) : <span className={styles.placeholder}>Elegí una fecha</span>}
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M3 10h18M8 2v5M16 2v5" />
        </svg>
      </button>

      {open && (
        <div ref={popover} id={id} role="dialog" aria-label={label} className={styles.popover}>
          <div className={styles.head}>
            <button
              type="button"
              className={styles.nav}
              aria-label="Mes anterior"
              // Sin disabled: al llegar al primer mes el botón perdería el foco.
              aria-disabled={isFirstMonth}
              onClick={() => !isFirstMonth && goTo(addMonths(active, -1))}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m15 5-7 7 7 7" />
              </svg>
            </button>
            <p id={`${id}-month`} className={`${styles.month} display`} aria-live="polite">
              {formatMonth(active)}
            </p>
            <button
              type="button"
              className={styles.nav}
              aria-label="Mes siguiente"
              onClick={() => goTo(addMonths(active, 1))}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 5 7 7-7 7" />
              </svg>
            </button>
          </div>

          <table role="grid" aria-labelledby={`${id}-month`} className={styles.grid} onKeyDown={onGridKeyDown}>
            <thead>
              <tr>
                {weekdays.map((name) => (
                  <th key={name} scope="col" abbr={name}>
                    {name.slice(0, 2)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {monthWeeks(active).map((week, index) => (
                <tr key={index}>
                  {week.map((day, column) => (
                    <td key={column} role="gridcell" aria-selected={day ? day === value : undefined}>
                      {day && (
                        <button
                          type="button"
                          data-day={day}
                          className={styles.day}
                          aria-label={formatLongDay(day)}
                          aria-current={day === today ? "date" : undefined}
                          tabIndex={day === active ? 0 : -1}
                          disabled={day < min}
                          onClick={() => {
                            onChange(day);
                            close();
                          }}
                        >
                          {Number(day.slice(8))}
                        </button>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
