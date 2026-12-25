/**
 * Kod koji radi unutar izolovanog okvira (iframe) React zadataka. `scripts/build-react-frame.mjs` ga zajedno sa
 * React-om pakuje u `public/react-frame/frame.js`. Okvir nema pristup stranici: razgovara samo porukama.
 */
import * as React from "react";
import { createRoot, type Root } from "react-dom/client";
import { executeTests, type ExecInput, type ExtraGlobals } from "../execute";
import { createScreen } from "./screen";

export type FrameMessage = { type: "run"; input: ExecInput } | { type: "preview"; code: string; element: string };

const { act } = React;
const post = (message: unknown) => window.parent.postMessage(message, "*");
const setActEnvironment = (on: boolean) => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = on;
};

const requireModule = (name: string) => {
  if (name === "react") return React;
  throw new Error(`Cannot find module '${name}'`);
};
const moduleGlobals = () => {
  const exports = {};
  return { React, require: requireModule, exports, module: { exports } };
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** React upozorenja (npr. lista bez `key`) stižu preko `console.error` sa `%s` u tekstu. */
function formatConsole([first, ...rest]: unknown[]): string {
  const text = String(first instanceof Error ? first.message : first).replace(/%[soOd]/g, () => String(rest.shift() ?? ""));
  return text.split("\n")[0].trim();
}

/** `value` se postavlja mimo React-a, kao što to radi browser, pa React vidi promenu i poziva `onChange`. */
function setValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
}

let hasTakenFocus = false;
/**
 * Prelazak fokusa u okvir ide preko drugog procesa i kasni, a kad stigne, ume da poništi `el.focus()`. Zato se pre prve
 * radnje korisnika fokusira probno dugme i čeka da fokus na njemu ostane, ali ne duže od pola sekunde.
 */
async function takeFocus() {
  if (hasTakenFocus) return;
  hasTakenFocus = true;
  const probe = document.body.appendChild(document.createElement("button"));
  const end = performance.now() + 500;
  let steady = 0;
  await act(async () => {
    while (steady < 3 && performance.now() < end) {
      probe.focus();
      await wait(15);
      steady = document.activeElement === probe ? steady + 1 : 0;
    }
  });
  probe.remove();
}

const reactGlobals: ExtraGlobals = ({ console, isHidden }) => {
  let mounted: { root: Root; container: HTMLElement }[] = [];
  const shown = new Set<string>();
  window.console.error = (...args: unknown[]) => {
    const text = formatConsole(args);
    if (isHidden() || shown.has(text)) return;
    shown.add(text);
    console.warn(text);
  };

  onReload = () => {
    if (!isHidden()) console.warn("The page was reloaded: the form was submitted without event.preventDefault()");
    for (const { container } of mounted) container.remove();
  };

  const user = {
    async click(el: HTMLElement) {
      await takeFocus();
      await act(async () => {
        if ("focus" in el) el.focus();
        el.click();
      });
    },
    /** Dodaje tekst znak po znak, kao kucanje. */
    async type(el: HTMLInputElement, text: string) {
      await takeFocus();
      await act(async () => el.focus());
      for (const char of text) {
        await act(async () => {
          setValue(el, el.value + char);
          el.dispatchEvent(new InputEvent("input", { bubbles: true, data: char }));
        });
      }
    },
    async clear(el: HTMLInputElement) {
      await act(async () => {
        setValue(el, "");
        el.dispatchEvent(new InputEvent("input", { bubbles: true }));
      });
    },
    async selectOptions(el: HTMLSelectElement, value: string) {
      await act(async () => {
        setValue(el, value);
        el.dispatchEvent(new Event("change", { bubbles: true }));
      });
    },
    async keyboard(el: HTMLElement, key: string) {
      await act(async () => {
        el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      });
    },
  };

  return {
    ...moduleGlobals(),
    async render(element: React.ReactNode) {
      const container = document.body.appendChild(document.createElement("div"));
      const root = createRoot(container);
      mounted.push({ root, container });
      await act(async () => root.render(element));
      return {
        container,
        rerender: (next: React.ReactNode) => act(async () => root.render(next)),
        unmount: () => act(async () => root.unmount()),
      };
    },
    screen: createScreen(() => document.body),
    user,
    /** Ponavlja proveru dok ne prođe, najviše sekundu. Za podatke koji stižu kasnije. */
    async waitFor(check: () => unknown) {
      const end = performance.now() + 1000;
      for (;;) {
        try {
          return await check();
        } catch (e) {
          if (performance.now() > end) throw e;
          await act(async () => void (await wait(10)));
        }
      }
    },
    wait: (ms: number) => act(async () => void (await wait(ms))),
    async __afterEach() {
      for (const { root, container } of mounted) {
        try {
          await act(async () => root.unmount());
        } catch {
          // Greška pri uklanjanju ne sme da obori sledeći test.
        }
        container.remove();
      }
      mounted = [];
    },
  };
};

function showError(e: unknown) {
  const box = document.createElement("pre");
  box.className = "error";
  box.textContent = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  document.body.replaceChildren(box);
}

function preview(code: string, element: string) {
  const globals = moduleGlobals();
  try {
    const make = new Function(...Object.keys(globals), `"use strict";\n${code}\n;return (${element});`);
    const root = createRoot(document.body.appendChild(document.createElement("div")), {
      onUncaughtError: (e) => queueMicrotask(() => showError(e)),
    });
    root.render(make(...Object.values(globals)));
  } catch (e) {
    showError(e);
  }
}

/**
 * Okvir u posebnom procesu dobije svoju veličinu tek pošto ga stranica nacrta. Dok je nema, nema ni rasporeda:
 * `focus()` ne radi, a sve visine su 0. Zato testovi čekaju, ali ne duže od pola sekunde.
 */
async function hasLayout() {
  const end = performance.now() + 500;
  while (document.documentElement.clientWidth === 0 && performance.now() < end) await wait(5);
}

window.addEventListener("message", async (e: MessageEvent<FrameMessage>) => {
  if (e.source !== window.parent) return;
  if (e.data.type === "run") {
    await hasLayout();
    setActEnvironment(true);
    post({ type: "started" });
    void executeTests(e.data.input, post, reactGlobals);
  } else if (e.data.type === "preview") {
    preview(e.data.code, e.data.element);
  }
});

// Forma bez `event.preventDefault()` u pravoj aplikaciji ponovo učita stranicu, pa se stanje izgubi.
// Okvir ne sme da ode na drugu stranicu, zato se isto to oponaša brisanjem ekrana.
let onReload = () => document.body.replaceChildren();
window.addEventListener("submit", (e) => {
  if (e.defaultPrevented) return;
  e.preventDefault();
  onReload();
});

post({ type: "ready" });
