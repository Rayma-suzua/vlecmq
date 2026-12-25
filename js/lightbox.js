(function () {
    let active = null;

    function openLightbox(src) {
        if (active) return;

        const lb = document.createElement("div");
        lb.className = "lightbox";
        lb.innerHTML = `
            <div class="lightbox-toolbar">
                <button type="button" data-act="out" title="Уменьшить">−</button>
                <span class="lightbox-zoom-label">100%</span>
                <button type="button" data-act="in" title="Увеличить">+</button>
                <button type="button" data-act="reset" title="Сбросить">⟲</button>
                <button type="button" data-act="close" title="Закрыть">✕</button>
            </div>
            <div class="lightbox-stage">
                <img class="lightbox-img" alt="" draggable="false">
            </div>
        `;
        document.body.appendChild(lb);
        active = lb;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const stage = lb.querySelector(".lightbox-stage");
        const img = lb.querySelector(".lightbox-img");
        const label = lb.querySelector(".lightbox-zoom-label");
        img.src = src;

        const MIN = 1, MAX = 8;
        let scale = 1, tx = 0, ty = 0;

        function clamp() {
            const maxX = Math.max(0, (img.offsetWidth * scale - stage.clientWidth) / 2);
            const maxY = Math.max(0, (img.offsetHeight * scale - stage.clientHeight) / 2);
            tx = Math.min(maxX, Math.max(-maxX, tx));
            ty = Math.min(maxY, Math.max(-maxY, ty));
        }

        function apply() {
            clamp();
            img.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
            label.textContent = Math.round(scale * 100) + "%";
            stage.classList.toggle("zoomed", scale > 1);
        }

        // зум к точке под курсором / пальцами
        function zoomAt(newScale, clientX, clientY) {
            newScale = Math.min(MAX, Math.max(MIN, newScale));
            const r = stage.getBoundingClientRect();
            const centerX = r.left + r.width / 2;
            const centerY = r.top + r.height / 2;
            const cx = (clientX ?? centerX) - centerX;
            const cy = (clientY ?? centerY) - centerY;
            const k = newScale / scale;
            tx = cx - (cx - tx) * k;
            ty = cy - (cy - ty) * k;
            scale = newScale;
            if (scale === 1) { tx = 0; ty = 0; }
            apply();
        }

        function reset() {
            scale = 1; tx = 0; ty = 0;
            apply();
        }

        function close() {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = prevOverflow;
            lb.remove();
            active = null;
        }

        function onKey(e) {
            if (e.key === "Escape") close();
            else if (e.key === "+" || e.key === "=") zoomAt(scale * 1.3);
            else if (e.key === "-" || e.key === "_") zoomAt(scale / 1.3);
            else if (e.key === "0") reset();
        }
        document.addEventListener("keydown", onKey);

        // кнопки
        lb.querySelector(".lightbox-toolbar").addEventListener("click", (e) => {
            const btn = e.target.closest("button");
            if (!btn) return;
            const act = btn.dataset.act;
            if (act === "in") zoomAt(scale * 1.4);
            else if (act === "out") zoomAt(scale / 1.4);
            else if (act === "reset") reset();
            else if (act === "close") close();
        });

        // колесо мыши
        stage.addEventListener("wheel", (e) => {
            e.preventDefault();
            zoomAt(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY);
        }, { passive: false });

        // перетаскивание
        const pointers = new Map();
        let dragStart = null;
        let pinchDist = 0;
        let moved = false;
        let lastTap = 0;

        stage.addEventListener("pointerdown", (e) => {
            stage.setPointerCapture(e.pointerId);
            if (pointers.size === 0) moved = false;
            pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pointers.size === 1) {
                dragStart = { x: e.clientX, y: e.clientY, tx, ty };
            } else if (pointers.size === 2) {
                const [a, b] = [...pointers.values()];
                pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
            }
        });

        stage.addEventListener("pointermove", (e) => {
            if (!pointers.has(e.pointerId)) return;
            pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

            if (pointers.size === 2) {
                const [a, b] = [...pointers.values()];
                const d = Math.hypot(a.x - b.x, a.y - b.y);
                if (pinchDist) zoomAt(scale * d / pinchDist, (a.x + b.x) / 2, (a.y + b.y) / 2);
                pinchDist = d;
                moved = true;
            } else if (pointers.size === 1 && dragStart) {
                const dx = e.clientX - dragStart.x;
                const dy = e.clientY - dragStart.y;
                if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
                if (scale > 1) {
                    tx = dragStart.tx + dx;
                    ty = dragStart.ty + dy;
                    apply();
                }
            }
        });

        function endPointer(e) {
            pointers.delete(e.pointerId);
            pinchDist = 0;
            if (pointers.size === 1) {
                const p = [...pointers.values()][0];
                dragStart = { x: p.x, y: p.y, tx, ty };
            } else {
                dragStart = null;
            }
        }

        stage.addEventListener("pointerup", (e) => {
            const wasTap = pointers.size === 1 && !moved;
            endPointer(e);
            if (!wasTap) return;

            const r = img.getBoundingClientRect();
            const inside = e.clientX >= r.left && e.clientX <= r.right &&
                e.clientY >= r.top && e.clientY <= r.bottom;

            if (!inside) { close(); return; }      // тап по фону закрывает

            const now = Date.now();
            if (now - lastTap < 300) {              // двойной клик / двойной тап
                lastTap = 0;
                if (scale > 1) reset();
                else zoomAt(2.5, e.clientX, e.clientY);
            } else {
                lastTap = now;
            }
        });
        stage.addEventListener("pointercancel", endPointer);
    }

    window.openLightbox = openLightbox;

    // клик по картинкам в тексте страниц и в комментариях тоже открывает зум
    document.addEventListener("click", (e) => {
        const img = e.target.closest(".page-body img, .page-cover-img, .secret-landing-cover, .comment-text img");
        if (!img || img.closest(".ql-editor")) return;
        window.openLightbox(img.currentSrc || img.src);
    });
})();