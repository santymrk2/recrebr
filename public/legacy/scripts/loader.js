      (function initLoader() {
        const overlay = document.getElementById("loading");
        if (!overlay) return;
        document.body.classList.add("is-loading");
        const pctEl = overlay.querySelector("#loaderPct");
        const start = performance.now();
        const RAMP_MS = 3200;
        const MIN_MS = 1600;
        // Tope de espera a la isla 3D cuando el resto ya está: si no llega,
        // termina de cargar en su sección.
        const ISLAND_MAX_MS = 6000;
        // Tope de espera a las letras 3D. Dependen de otros servidores: si no
        // cargan, la página se muestra igual, sin ellas.
        const LETTERS_MAX_MS = 10000;
        const island = new Promise((resolve) => {
          addEventListener("island:settled", resolve, { once: true });
        });
        let progress = 0;
        let ready = false;
        let readyAt = 0;
        let popped = false;
        let completing = false;

        function render() {
          pctEl.textContent = String(Math.round(progress * 100));
        }

        function pop() {
          if (popped) return;
          popped = true;
          overlay.classList.add("popping");
          document.body.classList.remove("is-loading");
          setTimeout(() => overlay.classList.add("hidden"), 800);
        }

        function loop(now) {
          if (popped) return;
          if (!ready) {
            const target = Math.min(0.92, (now - start) / RAMP_MS);
            progress += (target - progress) * 0.06 + 0.0015;
            if (progress > 0.92) progress = 0.92;
          } else {
            progress = Math.min(1, 0.92 + ((now - readyAt) / 500) * 0.08);
            if (progress >= 1) {
              progress = 1;
              render();
              pop();
              return;
            }
          }
          render();
          requestAnimationFrame(loop);
        }

        window.__loader = {
          get progress() {
            return progress;
          },
          async complete() {
            if (completing) return;
            completing = true;
            const after = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
            const hasIsland = document.querySelector(".games-stage[data-island]");
            await Promise.all([
              after(MIN_MS - (performance.now() - start)),
              hasIsland && Promise.race([island, after(ISLAND_MAX_MS)]),
            ]);
            ready = true;
            readyAt = performance.now();
          },
          hide: pop,
        };

        setTimeout(() => {
          if (!completing) pop();
        }, LETTERS_MAX_MS);
        // Si el script de las letras falla, no hace falta esperar el tope. El error
        // de un <script> no burbujea: se escucha en la captura.
        addEventListener(
          "error",
          (event) => {
            if (event.target instanceof HTMLScriptElement && event.target.src.endsWith("/hero3d.js")) pop();
          },
          true,
        );

        requestAnimationFrame(loop);
      })();
