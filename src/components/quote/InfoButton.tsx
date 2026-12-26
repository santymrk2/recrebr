"use client";

import { useId, useRef } from "react";
import { CloseIcon, InfoIcon } from "@/components/quote/icons";

type Props = {
  title: string;
  // Lo que lee un lector de pantalla cuando el botón es solo el ícono.
  label: string;
  // Texto visible al lado del ícono.
  text?: string;
  children: React.ReactNode;
};

// Se abre tocando, no al pasar el mouse: en el celular no hay "hover".
export function InfoButton({ title, label, text, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        className={text ? "cz-info cz-info-text" : "cz-info"}
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => dialog.current?.showModal()}
      >
        <InfoIcon />
        {text}
      </button>
      {/* El clic en el fondo oscuro llega con el propio <dialog> como target. */}
      <dialog
        ref={dialog}
        className="cz-sheet"
        aria-labelledby={titleId}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="cz-sheet-body">
          <div className="cz-card-head">
            <h2 id={titleId}>{title}</h2>
            <button
              type="button"
              className="cz-icon-btn"
              aria-label="Cerrar"
              onClick={() => dialog.current?.close()}
            >
              <CloseIcon />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
