// Diagrames per passos (.dg[data-passos]) i llistes de passos clicables (.dg-llista[data-diagrama]).
// - Clic en un element de la llista: mostra aquell pas al diagrama (un segon clic torna a l'inici).
// El diagrama i la llista es comuniquen amb els esdeveniments `dg:set` (llista → diagrama)
// i `dg:canvi` (diagrama → llista).
(function () {
    function iniciarDiagrama(dg) {
        if (dg.dataset.iniciat) return;
        dg.dataset.iniciat = "1";


        const mostrar = (pas) => {
            dg.dataset.pas = String(pas);
            dg.dispatchEvent(new CustomEvent("dg:canvi", { detail: pas }));
        };

        dg.addEventListener("dg:set", (e) => mostrar(e.detail));

        // Pantalla completa (amb el text del pas) i canvi de pas amb el teclat.
        const fs = dg.querySelector('[class$="-fs"]');
        if (fs) {
            if (!document.fullscreenEnabled) {
                fs.hidden = true;
            } else {
                fs.addEventListener("click", () => {
                    if (document.fullscreenElement === dg) document.exitFullscreen();
                    else dg.requestFullscreen();
                });
                document.addEventListener("fullscreenchange", () => {
                    const activa = document.fullscreenElement === dg;
                    fs.setAttribute("aria-label", activa ? "Ix de la pantalla completa" : "Pantalla completa");
                });
            }
        }
        dg.addEventListener("keydown", (e) => {
            if (document.fullscreenElement !== dg) return;
            const n = Number(dg.dataset.passos);
            const actual = Number(dg.dataset.pas);
            if (e.key === "ArrowRight") mostrar(Math.min(n, actual + 1));
            else if (e.key === "ArrowLeft") mostrar(Math.max(0, actual - 1));
        });

        // Transparències (reveal.js): els fragments buits `.fragment` fan avançar el diagrama.
        const frags = dg.querySelectorAll(".fragment");
        if (frags.length) {
            const esperar = setInterval(() => {
                if (!window.Reveal || !Reveal.on || !Reveal.isReady || !Reveal.isReady()) return;
                clearInterval(esperar);
                const sincronitzarFrags = () => {
                    mostrar(dg.querySelectorAll(".fragment.visible").length);
                };
                Reveal.on("fragmentshown", sincronitzarFrags);
                Reveal.on("fragmenthidden", sincronitzarFrags);
            }, 200);
        }

        // Botons «‹ 1 2 3 4 ›» del diagrama.
        const nav = dg.querySelector('[role="group"]');
        if (nav) {
            const n = Number(dg.dataset.passos);
            const ant = nav.querySelector('[class$="-ant"]');
            const seg = nav.querySelector('[class$="-seg"]');
            const nums = [...nav.querySelectorAll("button[data-pas]")];
            const actual = () => Number(dg.dataset.pas);
            const sincronitzar = () => {
                nums.forEach((b) => b.classList.toggle("activa", Number(b.dataset.pas) === actual()));
                ant.disabled = actual() <= 0;
                seg.disabled = actual() >= n;
            };
            ant.addEventListener("click", () => mostrar(Math.max(0, actual() - 1)));
            seg.addEventListener("click", () => mostrar(Math.min(n, actual() + 1)));
            nums.forEach((b) => b.addEventListener("click", () => mostrar(Number(b.dataset.pas))));
            dg.addEventListener("dg:canvi", sincronitzar);
            sincronitzar();
        }
    }

    function iniciarLlista(llista) {
        if (llista.dataset.iniciat) return;
        llista.dataset.iniciat = "1";

        const dg = document.getElementById(llista.dataset.diagrama);
        if (!dg) return;
        const items = [...llista.querySelectorAll("ol > li")];

        const marcar = (pas) => items.forEach((li) => {
            const activa = li.dataset.pas === String(pas);
            li.classList.toggle("activa", activa);
            li.setAttribute("aria-pressed", String(activa));
        });
        const triar = (li) => {
            const nou = dg.dataset.pas === li.dataset.pas ? 0 : Number(li.dataset.pas);
            dg.dispatchEvent(new CustomEvent("dg:set", { detail: nou }));
        };

        items.forEach((li, i) => {
            li.dataset.pas = String(i + 1);
            li.tabIndex = 0;
            li.setAttribute("role", "button");
            li.addEventListener("click", (e) => { if (!e.target.closest("a")) triar(li); });
            li.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); triar(li); }
            });
        });
        dg.addEventListener("dg:canvi", (e) => marcar(e.detail));
        marcar(dg.dataset.pas);
    }

    // Exportació a PDF de les transparències (reveal.js amb ?print-pdf): reveal.js genera una pàgina
    // per cada fragment; en acabar, cada diagrama adopta el pas que correspon als fragments visibles.
    function pasosPerAPdf() {
        if (!/print-pdf/.test(location.search)) return;
        const esperar = setInterval(() => {
            if (!window.Reveal || !Reveal.on) return;
            clearInterval(esperar);
            Reveal.on("pdf-ready", () => {
                document.querySelectorAll(".dg-diapo[data-passos], .dgp-diapo[data-passos]").forEach((dg) => {
                    dg.dataset.pas = String(dg.querySelectorAll(".fragment.visible").length);
                });
            });
        }, 50);
    }
    pasosPerAPdf();

    const iniciarTots = () => {
        document.querySelectorAll(".dg[data-passos], .dgp[data-passos]").forEach(iniciarDiagrama);
        document.querySelectorAll(".dg-llista[data-diagrama], .dgp-llista[data-diagrama]").forEach(iniciarLlista);
    };

    // Càrrega inicial i navegació instantània del tema (les dues vies són idempotents).
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", iniciarTots);
    } else {
        iniciarTots();
    }
    if (typeof document$ !== "undefined") {
        document$.subscribe(iniciarTots);
    }
})();
