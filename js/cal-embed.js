import { CAL_LINK } from "./config.js";

let initialized = false;

export function mountCalInline(calLinkOverride, prefillEmail) {
  const oldEl = document.getElementById("my-cal-inline");
  if (!oldEl) return;
  const freshEl = oldEl.cloneNode(false);
  oldEl.replaceWith(freshEl);
  const config = { layout: "month_view", theme: "light" };
  if (prefillEmail) config.email = prefillEmail;
  window.Cal?.("inline", {
    elementOrSelector: "#my-cal-inline",
    calLink: calLinkOverride || CAL_LINK,
    config,
  });
}

export function initCalEmbed() {
  if (initialized) return;
  initialized = true;

  ((C, A, L) => {
    const p = (a, ar) => {
      a.q.push(ar);
    };
    const d = C.document;
    C.Cal =
      C.Cal ||
      function () {
        const cal = C.Cal;
        const ar = arguments;
        if (!cal.loaded) {
          cal.ns = {};
          cal.q = cal.q || [];
          const script = d.createElement("script");
          script.src = A;
          d.head.appendChild(script);
          cal.loaded = true;
        }
        if (ar[0] === L) {
          const api = function () {
            p(api, arguments);
          };
          const namespace = ar[1];
          api.q = api.q || [];
          if (typeof namespace === "string") {
            cal.ns[namespace] = cal.ns[namespace] || api;
            p(cal.ns[namespace], ar);
            p(cal, ["initNamespace", namespace]);
          } else {
            p(cal, ar);
          }
          return;
        }
        p(cal, ar);
      };
  })(window, "https://app.cal.com/embed/embed.js", "init");

  window.CAL_LINK = CAL_LINK;
  window.Cal("init", { origin: "https://app.cal.com" });
  window.mountCalInline = mountCalInline;
  mountCalInline();

  window.Cal("ui", {
    theme: "light",
    cssVarsPerTheme: {
      light: {
        "cal-brand": "#648989",
      },
    },
    hideEventTypeDetails: false,
    layout: "month_view",
  });

  document.getElementById("book-another-btn")?.addEventListener("click", () => {
    mountCalInline();
  });
}
