(function () {
    function registerSpoilerFormat() {
        if (!window.Quill || Quill.imports["formats/spoiler"]) return;
        const Inline = Quill.import("blots/inline");
        class SpoilerBlot extends Inline {
            static create() {
                const node = super.create();
                node.classList.add("hidden");
                return node;
            }
            static formats(node) {
                return node.classList.contains("spoiler");
            }
        }
        SpoilerBlot.blotName = "spoiler";
        SpoilerBlot.tagName = "span";
        SpoilerBlot.className = "spoiler";
        Quill.register(SpoilerBlot);
    }
    registerSpoilerFormat();

    window.setupCommentSpoiler = function (quill, btn) {
        if (!quill || !btn) return;
        btn.type = "button";
        let lastRange = null;

        function updateState() {
            const r = quill.getSelection() || lastRange;
            btn.classList.toggle("active", r ? !!quill.getFormat(r).spoiler : false);
        }

        quill.on("selection-change", (range) => {
            if (range) lastRange = range;
            updateState();
        });
        quill.on("text-change", updateState);

        ["mousedown", "pointerdown"].forEach(ev =>
            btn.addEventListener(ev, (e) => e.preventDefault())
        );

        btn.addEventListener("click", () => {
            if (!quill.hasFocus()) quill.root.focus({ preventScroll: true });

            const range = quill.getSelection()
                || lastRange
                || { index: Math.max(0, quill.getLength() - 1), length: 0 };

            quill.setSelection(range.index, range.length, "silent");
            const active = !!quill.getFormat(range).spoiler;
            quill.format("spoiler", !active, "user");
            updateState();
        });
    };

    window.getCommentHtml = function (quill) {
        const tmp = document.createElement("div");
        tmp.innerHTML = quill.root.innerHTML;
        tmp.querySelectorAll(".spoiler").forEach(s => s.classList.add("hidden"));
        return tmp.innerHTML.trim();
    };

    window.insertSpoilerInTextarea = function (ta) {
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const selected = ta.value.slice(start, end);
        const open = "[spoiler]";
        const close = "[/spoiler]";
        ta.value = ta.value.slice(0, start) + open + selected + close + ta.value.slice(end);
        const caret = selected
            ? start + open.length + selected.length + close.length
            : start + open.length;
        ta.focus({ preventScroll: true });
        ta.setSelectionRange(caret, caret);
        ta.dispatchEvent(new Event("input"));
    };

    document.addEventListener("click", (e) => {
        const s = e.target.closest(".comment-text .spoiler, .comments-list .spoiler");
        if (!s || s.closest(".ql-editor")) return;
        if (s.hasAttribute("onclick")) return;
        s.classList.toggle("hidden");
    });
})();