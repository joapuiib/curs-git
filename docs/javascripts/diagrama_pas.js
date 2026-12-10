// Diagrames per passos (.dg[data-passos]) i llistes de passos clicables (.dg-llista[data-diagrama]).
// - Clic en un element de la llista: mostra aquell pas al diagrama (un segon clic torna a l'inici).
// El diagrama i la llista es comuniquen amb els esdeveniments `dg:set` (llista → diagrama)
// i `dg:canvi` (diagrama → llista).
(function () {
    // Marca el botó del pas actual i desactiva les fletxes als extrems.
    function sincronitzarNav(dg) {
        const nav = dg.querySelector('[role="group"]');
        if (!nav) return;
        const actual = Number(dg.dataset.pas);
        nav.querySelectorAll("button[data-pas]").forEach((b) => b.classList.toggle("activa", Number(b.dataset.pas) === actual));
        nav.querySelector('[class$="-ant"]').disabled = actual <= 0;
        nav.querySelector('[class$="-seg"]').disabled = actual >= Number(dg.dataset.passos);
    }

    function mostrarPas(dg, pas) {
        dg.dataset.pas = String(pas);
        sincronitzarNav(dg);
        dg.dispatchEvent(new CustomEvent("dg:canvi", { detail: pas }));
    }

    // Botons «‹ 1 2 3 4 ›». L'esdeveniment es delega en el document perquè també funcionen en les
    // còpies del diagrama, com la vista prèvia de les referències (xref), que no copia els listeners.
    document.addEventListener("click", (e) => {
        const boto = e.target.closest && e.target.closest('[role="group"] > button');
        const dg = boto && boto.closest("[data-passos]");
        if (!dg) return;
        const actual = Number(dg.dataset.pas);
        if (boto.dataset.pas !== undefined) mostrarPas(dg, Number(boto.dataset.pas));
        else if (boto.matches('[class$="-ant"]')) mostrarPas(dg, Math.max(0, actual - 1));
        else if (boto.matches('[class$="-seg"]')) mostrarPas(dg, Math.min(Number(dg.dataset.passos), actual + 1));
    });

    function iniciarDiagrama(dg) {
        if (dg.dataset.iniciat) return;
        dg.dataset.iniciat = "1";

        const mostrar = (pas) => mostrarPas(dg, pas);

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

        sincronitzarNav(dg);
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
        // `data-base` és el pas del primer element. Quan és 1, el pas 0 és l'estat inicial, sense explicació.
        const base = Number(llista.dataset.base || 1);
        const triar = (li) => {
            const nou = base === 1 && dg.dataset.pas === li.dataset.pas ? 0 : Number(li.dataset.pas);
            dg.dispatchEvent(new CustomEvent("dg:set", { detail: nou }));
        };

        items.forEach((li, i) => {
            li.dataset.pas = String(i + base);
            li.tabIndex = 0;
            li.setAttribute("role", "button");
            li.addEventListener("click", (e) => { if (!e.target.closest("a")) triar(li); });
            li.addEventListener("keydown", (e) => {
                if (e.target === li && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); triar(li); }
            });
        });
        // En les escenes, la llista és l'única font del text: s'omple el panell que hi ha davall del diagrama
        // (el que es veu en mòbil i en pantalla completa).
        if (dg.matches("[data-esc]")) {
            items.forEach((li, i) => {
                const bloc = dg.querySelector(`[data-per="${i}"]`);
                if (!bloc) return;
                const cos = (li.querySelector(":scope > p") || li).cloneNode(true);
                const titol = cos.querySelector(":scope > strong");
                const [capcalera, text] = bloc.querySelectorAll("p");
                if (titol) {
                    capcalera.replaceChildren(capcalera.firstElementChild);   // només el número
                    capcalera.insertAdjacentHTML("beforeend", titol.innerHTML.replace(/\.$/, ""));
                    titol.remove();
                }
                text.innerHTML = cos.innerHTML.trim();
            });
        }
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
