// Fichas de los juegos. La URL manda: #juego-<id> abierto = ficha abierta. Así
// cada ficha se puede compartir y el botón "atrás" del celular la cierra.
// Con la isla 3D (.games-stage[data-island]) los juegos se ven a pantalla completa
// (#islas, y también con una ficha abierta) y la ficha va al costado del juego; sin
// 3D, es un modal que sale de la tarjeta. La isla pide abrir o cerrar una ficha con
// "games:pick" y volver un paso con "games:back"; se entera de los cambios con
// "games:change" (la ficha) y "games:view" (la pantalla completa).
(function gameDialogs() {
  const root = document.getElementById("catalog-root");
  if (!root || !window.HTMLDialogElement) return;
  const stage = root.closest(".games-stage");
  const hasIsland = () => stage.dataset.island !== undefined;
  const dialogs = [...root.querySelectorAll(".game-dialog")];

  const cards = [...root.querySelectorAll(".game-card-link")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const closing = new Map();

  // La ficha crece desde la tarjeta tocada y al cerrar vuelve a ella.
  const animate = (dialog, reverse) => {
    if (reducedMotion.matches) return null;
    if (hasIsland()) {
      const side = matchMedia("(max-width: 760px)").matches ? "0, 100%" : "40px, 0";
      return [
        dialog.animate(
          [
            { transform: `translate(${side})`, opacity: 0 },
            { transform: "none", opacity: 1 },
          ],
          {
            duration: reverse ? 200 : 380,
            easing: reverse ? "ease-in" : "cubic-bezier(0.3, 0, 0.1, 1)",
            direction: reverse ? "reverse" : "normal",
            fill: "both",
          },
        ),
      ];
    }
    const card = cards.find((c) => c.hash === `#${dialog.id}`);
    const from = card.getBoundingClientRect();
    const to = dialog.getBoundingClientRect();
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top - to.top;
    // En el celular miden casi lo mismo: con un tope igual se nota que crece.
    const scale = Math.min(from.width / to.width, 0.85);
    const options = {
      duration: reverse ? 280 : 460,
      easing: reverse ? "cubic-bezier(0.4, 0, 0.2, 1)" : "cubic-bezier(0.3, 0, 0.1, 1)",
      direction: reverse ? "reverse" : "normal",
      fill: "both",
    };
    const animations = [
      dialog.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: 0 },
          { opacity: 1, offset: 0.35 },
          { transform: "none", opacity: 1 },
        ],
        options,
      ),
    ];
    try {
      animations.push(
        dialog.animate([{ opacity: 0 }, { opacity: 1 }], { ...options, pseudoElement: "::backdrop" }),
      );
    } catch {
      // Navegador sin animación de ::backdrop: el fondo aparece de una.
    }
    return animations;
  };

  const openDialog = (dialog) => {
    // Se reabrió mientras se estaba cerrando: alcanza con frenar el cierre.
    if (closing.has(dialog)) {
      closing.get(dialog).forEach((a) => a.cancel());
      closing.delete(dialog);
      return;
    }
    if (dialog.open) return;
    if (hasIsland()) dialog.show();
    else dialog.showModal();
    animate(dialog, false)?.forEach((a) => {
      a.onfinish = () => a.cancel();
    });
  };

  const closeDialog = (dialog) => {
    if (!dialog.open || closing.has(dialog)) return;
    const animations = animate(dialog, true);
    if (!animations) return dialog.close();
    closing.set(dialog, animations);
    animations[0].onfinish = () => {
      closing.delete(dialog);
      dialog.close();
      animations.forEach((a) => a.cancel());
    };
  };

  const VIEW = "#islas";
  let viewing = false;
  // Dónde estaba la página, para volver ahí.
  let returnTo = 0;
  const setViewing = (next) => {
    if (next === viewing) return;
    viewing = next;
    if (next) {
      returnTo = scrollY;
      history.scrollRestoration = "manual";
    }
    document.body.classList.toggle("islands-open", next);
    if (!next) scrollTo({ top: returnTo, behavior: "instant" });
    document.dispatchEvent(new CustomEvent("games:view", { detail: next }));
  };

  const sync = () => {
    const id = location.hash.slice(1);
    const target = dialogs.find((d) => d.id === id);
    setViewing(hasIsland() && (!!target || location.hash === VIEW));
    dialogs.forEach((d) => {
      if (d !== target) closeDialog(d);
    });
    if (target) openDialog(target);
    // El gutter evita que al bloquear el scroll cambie el ancho de la página.
    const locked = target && !hasIsland();
    document.documentElement.style.scrollbarGutter = locked ? "stable" : "";
    document.body.style.overflow = locked ? "hidden" : "";
    document.dispatchEvent(
      new CustomEvent("games:change", { detail: target ? target.id.replace("juego-", "") : null }),
    );
  };

  // Se pidió volver un paso y el navegador todavía no avisó.
  let leaving = false;
  // La ficha que se pidió mientras se cerraba otra.
  let pending = null;
  const open = (hash) => {
    if (leaving) {
      pending = hash;
      return;
    }
    // De un juego a otro no se suman pasos: "atrás" siempre cierra la ficha.
    if (dialogs.some((d) => `#${d.id}` === location.hash)) history.replaceState(history.state, "", hash);
    else history.pushState({ gameDialog: true }, "", hash);
    sync();
  };

  const dismiss = () => {
    // Un segundo toque durante el cierre no tiene que volver otra página atrás.
    if (leaving || dialogs.every((d) => !d.open || closing.has(d))) return;
    if (history.state?.gameDialog) {
      leaving = true;
      history.back();
    } else {
      history.replaceState(null, "", hasIsland() ? VIEW : location.pathname + location.search);
      sync();
    }
  };

  const back = () => {
    if (dialogs.some((d) => d.open)) dismiss();
    else if (leaving) return;
    else if (history.state?.islandView) {
      leaving = true;
      history.back();
    } else {
      history.replaceState(null, "", location.pathname + location.search);
      sync();
    }
  };

  document.addEventListener("click", (e) => {
    if (!e.target.closest(`a[href="${VIEW}"]`) || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    history.pushState({ islandView: true }, "", VIEW);
    sync();
  });
  document.addEventListener("games:back", back);

  root.addEventListener("click", (e) => {
    const card = e.target.closest(".game-card-link");
    if (card) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      open(card.hash);
      return;
    }
    const step = e.target.closest("[data-gallery-step]");
    if (step) {
      const track = step.parentElement.querySelector(".game-gallery-track");
      track.scrollBy({
        left: Number(step.dataset.galleryStep) * track.clientWidth,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
      return;
    }
    // El fondo oscuro es parte del <dialog>: un click ahí llega con el propio
    // dialog como target.
    if (e.target.closest("[data-dialog-close]") || e.target.matches(".game-dialog")) dismiss();
  });

  document.addEventListener("games:pick", (e) => {
    if (e.detail) open(`#juego-${e.detail}`);
    else if (dialogs.some((d) => d.open)) dismiss();
  });
  // Un <dialog> que no es modal no se cierra solo con Escape.
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && viewing) back();
  });

  dialogs.forEach((dialog) => {
    // Escape: se cierra por la URL, igual que el resto.
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      dismiss();
    });

    const count = dialog.querySelector(".game-gallery-count");
    if (!count) return;
    const track = dialog.querySelector(".game-gallery-track");
    const prev = dialog.querySelector(".is-prev");
    const next = dialog.querySelector(".is-next");
    const total = track.children.length;
    const update = () => {
      const index = Math.round(track.scrollLeft / (track.clientWidth || 1));
      const label = `${index + 1} / ${total}`;
      if (count.textContent !== label) count.textContent = label;
      prev.disabled = index === 0;
      next.disabled = index === total - 1;
    };
    track.addEventListener("scroll", update, { passive: true });
    update();
  });

  addEventListener("popstate", (e) => {
    leaving = false;
    // Un paso guardado antes de que cargara Next no tiene sus datos, y Next recargaría
    // la página al volver a él.
    if ((e.state?.gameDialog || e.state?.islandView) && !e.state.__NA) e.stopImmediatePropagation();
    sync();
    if (pending) open(pending);
    pending = null;
    // Recién después de que el navegador decidió no mover el scroll.
    setTimeout(() => (history.scrollRestoration = "auto"));
  }, { capture: true }); // antes que Next
  addEventListener("hashchange", sync);
  addEventListener("pageshow", () => (leaving = false));

  // Link directo a una ficha: se espera a que termine la pantalla de carga y se
  // deja la página en su tarjeta, para que al cerrar se siga desde ahí.
  const card = cards.find((c) => location.hash && c.hash === location.hash);
  if (!card && location.hash !== VIEW) return;
  const openDirect = () => {
    if (hasIsland()) stage.closest("section").scrollIntoView({ block: "start", behavior: "instant" });
    else card?.scrollIntoView({ block: "center", behavior: "instant" });
    sync();
  };
  if (!document.body.classList.contains("is-loading")) return openDirect();
  const observer = new MutationObserver(() => {
    if (document.body.classList.contains("is-loading")) return;
    observer.disconnect();
    openDirect();
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
})();
