import type { WorkerFactory, WorkerLike } from "../adapters/worker";
import type { FrameMessage } from "./frame-entry";

export const REACT_FRAME_URL = "/react-frame/index.html";

/**
 * Izolovani okvir sa React-om, sa istim sučeljem kao Worker. `sandbox` bez
 * `allow-same-origin` znači da korisnikov
 * kod ne može do stranice ni do sačuvanog napretka, a browser okvir obično drži u posebnom procesu.
 */
export const createReactFrame: WorkerFactory = () => {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts allow-forms");
  // Bez ovoga noviji Chrome ne da okviru da pomeri fokus dok korisnik ne klikne u njega, pa `el.focus()` ne radi.
  frame.setAttribute("allow", "focus-without-user-activation");
  let focusedBefore: HTMLElement | null = null;
  frame.title = "tests";
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  // Mora da bude u vidnom polju (inače browser usporava okvir), ali nevidljiv i bez klikova.
  frame.style.cssText = "position:fixed;inset:0;width:800px;height:600px;border:0;opacity:0;pointer-events:none;z-index:-1";
  frame.src = REACT_FRAME_URL;

  let ready = false;
  let pending: FrameMessage | undefined;
  const send = (message: FrameMessage) => frame.contentWindow?.postMessage(message, "*");

  const onMessage = (e: MessageEvent) => {
    if (e.source !== frame.contentWindow) return;
    if (e.data?.type === "ready") {
      ready = true;
      if (pending) send(pending);
    } else worker.onmessage?.({ data: e.data });
  };

  const worker: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage(input) {
      focusedBefore = document.activeElement as HTMLElement | null;
      const message = { type: "run", input } as FrameMessage;
      if (ready) send(message);
      else pending = message;
    },
    terminate() {
      window.removeEventListener("message", onMessage);
      // Testovi su mogli da preuzmu fokus: vraća se u editor, ali samo ako korisnik u međuvremenu nije prešao drugde.
      const tookFocus = document.activeElement === frame;
      frame.remove();
      if (tookFocus) focusedBefore?.focus();
    },
  };

  window.addEventListener("message", onMessage);
  document.body.append(frame);
  return worker;
};
