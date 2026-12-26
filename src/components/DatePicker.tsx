"use client";

import { useEffect, useId, useRef, useState } from "react";
import { addDays, addMonths, dayRange, formatDays, formatLongDay, formatMonth, monthWeeks, todayLocal, weekday } from "@/lib/calendar";
import { formatDay } from "@/lib/format";
import styles from "./DatePicker.module.css";

const weekdays = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

type Props = {
  label: string;
} & (
  | {
      multiple?: false;
      /** yyyy-mm-dd, o vacío. */
      value: string;
      onChange: (date: string) => void;
    }
  | {
      /** Varios días, sueltos o seguidos. Siempre en orden. */
      multiple: true;
      value: string[];
      onChange: (dates: string[]) => void;
    }
) & {
  /** Primer día que se puede elegir. */
  min: string;
  disabled?: boolean;
  /** Clase del campo, para que se vea como los demás del formulario. */
  className?: string;
};

const dayAt = (e: React.PointerEvent) =>
  document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-day]")?.dataset.day;

export function DatePicker(props: Props) {
  const { label, min, disabled, className = "" } = props;
  const dates = props.multiple ? props.value : props.value ? [props.value] : [];
  const text = props.multiple ? formatDays(dates) : props.value && formatDay(props.value);
  const spokenText = props.multiple ? text : props.value && formatLongDay(props.value);
  const [open, setOpen] = useState(false);
  // El día donde está el teclado. También define qué mes se ve.
  const [active, setActive] = useState(min);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const focusDay = useRef(false);
  // Arrastrar de un día a otro marca (o desmarca) todos los del medio.
  const drag = useRef<{ from: string; to: string; before: string[] } | null>(null);
  const skipClick = useRef(false);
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
    goTo(dates.find((date) => date >= min) ?? min);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  const toggle = (before: string[], from: string, to: string) => {
    if (!props.multiple) return;
    const range = dayRange(from, to).filter((day) => day >= min);
    const others = before.filter((day) => !range.includes(day));
    props.onChange(before.includes(from) ? others : [...others, ...range].sort());
  };

  const pick = (day: string) => {
    if (skipClick.current) {
      skipClick.current = false;
      return;
    }
    if (props.multiple) {
      setActive(day);
      toggle(dates, day, day);
    } else {
      props.onChange(day);
      close();
    }
  };

  const dragHandlers = props.multiple && {
    onPointerDown: (e: React.PointerEvent) => {
      const day = dayAt(e);
      skipClick.current = false;
      drag.current = day && day >= min && e.button === 0 ? { from: day, to: day, before: dates } : null;
    },
    onPointerMove: (e: React.PointerEvent) => {
      const day = dayAt(e);
      if (!drag.current || !day || day === drag.current.to) return;
      drag.current.to = day;
      skipClick.current = true;
      toggle(drag.current.before, drag.current.from, day);
    },
    onPointerUp: () => (drag.current = null),
    onPointerCancel: () => (drag.current = null),
    // Con mouse se puede soltar afuera: ahí no llega el pointerup.
    onPointerEnter: (e: React.PointerEvent) => !e.buttons && (drag.current = null),
  };

  const onGridKeyDown = (e: React.KeyboardEvent) => {
    skipClick.current = false;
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
        aria-label={spokenText ? `${label}: ${spokenText}` : label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
      >
        {text ? (
          <span className={styles.text}>{text}</span>
        ) : (
          <span className={styles.placeholder}>{props.multiple ? "Elegí los días" : "Elegí una fecha"}</span>
        )}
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

          <table
            role="grid"
            aria-labelledby={`${id}-month`}
            aria-multiselectable={props.multiple}
            className={styles.grid}
            onKeyDown={onGridKeyDown}
            {...dragHandlers}
          >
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
                    <td key={column} role="gridcell" aria-selected={day ? dates.includes(day) : undefined}>
                      {day && (
                        <button
                          type="button"
                          data-day={day}
                          className={styles.day}
                          aria-label={formatLongDay(day)}
                          aria-current={day === today ? "date" : undefined}
                          tabIndex={day === active ? 0 : -1}
                          disabled={day < min}
                          onClick={() => pick(day)}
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
          {props.multiple && (
            <div className={styles.foot}>
              <p>Para marcar días seguidos, arrastrá.</p>
              <button type="button" className="cz-btn" onClick={close}>
                Listo
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
