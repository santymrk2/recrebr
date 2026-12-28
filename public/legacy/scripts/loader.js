      (function initLoader() {
        const overlay = document.getElementById("loading");
        if (!overlay) return;
        document.body.classList.add("is-loading");
        const pctEl = overlay.querySelector("#loaderPct");
        const start = performance.now();
        const RAMP_MS = 2500;
        const MIN_MS = 600;
        // Tope de espera a que se descargue el 3D: con una conexión lenta se muestra la
        // portada igual y aparece cuando está.
        const DOWNLOAD_MAX_MS = 4000;
        // Ya descargado, se espera a que se arme: hacerlo con la portada a la vista la traba.
        const BUILD_MAX_MS = 9000;
        let holding = false;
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
          hold() {
            holding = true;
          },
          async complete() {
            if (completing) return;
            completing = true;
            const after = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
            await after(MIN_MS - (performance.now() - start));
            ready = true;
            readyAt = performance.now();
          },
        };

        setTimeout(() => {
          if (!completing && !holding) pop();
        }, DOWNLOAD_MAX_MS);
        setTimeout(() => {
          if (!completing) pop();
        }, BUILD_MAX_MS);

        requestAnimationFrame(loop);
      })();
