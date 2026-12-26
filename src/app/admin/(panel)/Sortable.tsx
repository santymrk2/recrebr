"use client";

import { useId, type HTMLAttributes, type ReactNode } from "react";
import {
  closestCenter, DndContext, KeyboardSensor, MeasuringStrategy, MouseSensor, TouchSensor, useSensor, useSensors,
  type Announcements, type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type Handle = HTMLAttributes<HTMLButtonElement> & { ref: (element: HTMLElement | null) => void; type: "button" };

/** Lista que se ordena arrastrando: mouse, dedo o teclado (Espacio, flechas, Espacio). */
export function SortableList<T>({ items, getId, onChange, onStart, grid = false, holdToDrag = false, className, children }: {
  items: T[];
  getId: (item: T) => string;
  onChange: (items: T[]) => void;
  onStart?: (id: string) => void;
  grid?: boolean;
  /** En el celular hay que mantener apretado: para manijas grandes, sobre las que también se desliza la página. */
  holdToDrag?: boolean;
  className: string;
  children: ReactNode;
}) {
  const id = useId();
  const ids = items.map(getId);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: holdToDrag ? { delay: 220, tolerance: 8 } : { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const place = (over: UniqueIdentifier) => `Posición ${ids.indexOf(String(over)) + 1} de ${ids.length}.`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => place(active.id),
    onDragOver: ({ over }) => (over ? place(over.id) : undefined),
    onDragEnd: ({ over }) => (over ? `Listo. ${place(over.id)}` : "Sin cambios."),
    onDragCancel: () => "Cancelado. Vuelve a su lugar.",
  };
  return (
    <DndContext
      id={id} sensors={sensors} collisionDetection={closestCenter}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: "Para mover, apretá Espacio, usá las flechas y volvé a apretar Espacio. Escape cancela." },
      }}
      onDragStart={({ active }) => onStart?.(String(active.id))}
      onDragEnd={({ active, over }) => {
        if (over && over.id !== active.id) onChange(arrayMove(items, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
      }}
    >
      <SortableContext items={ids} strategy={grid ? rectSortingStrategy : verticalListSortingStrategy}>
        <ul className={className}>{children}</ul>
      </SortableContext>
    </DndContext>
  );
}

/** Un elemento de la lista. `handle` va en el botón desde el que se arrastra. */
export function SortableItem({ id, className, children }: { id: string; className?: string; children: (handle: Handle) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id, attributes: { roleDescription: "elemento que se puede mover" },
  });
  return (
    <li ref={setNodeRef} className={className} data-dragging={isDragging || undefined} style={{ transform: CSS.Translate.toString(transform), transition }}>
      {children({ ...attributes, ...listeners, ref: setActivatorNodeRef, type: "button" })}
    </li>
  );
}

export function Grip() {
  return (
    <svg className="adm-grip" viewBox="0 0 20 20" width="20" height="20" fill="currentColor" aria-hidden="true">
      {[5, 10, 15].map((y) => <g key={y}><circle cx="7" cy={y} r="1.6" /><circle cx="13" cy={y} r="1.6" /></g>)}
    </svg>
  );
}
