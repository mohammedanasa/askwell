import type { WidgetConfig } from "@askwell/shared";

const HIDDEN: Record<WidgetConfig["animation"], string> = {
  fade: "none",
  slide: "translateY(16px)",
  scale: "scale(.95)",
};

/**
 * The shadow root's styles. `buttonColor` is a checked `#rrggbb` and the other
 * values come from fixed lists, so nothing from the config can break out.
 * The panel sits above (or below, for top corners) the button on desktop and
 * goes full screen below 480 px. No motion under `prefers-reduced-motion`.
 */
export function css(config: WidgetConfig, text: string): string {
  const [v, h] = config.position.split("-") as [string, string];
  return `:host{all:initial}
.b,.p{position:fixed;z-index:2147483647;${h}:20px}
.b{${v}:20px;display:flex;align-items:center;gap:8px;min-height:48px;padding:0 18px;border:0;border-radius:24px;background:${config.buttonColor};color:${text};font:600 15px/1.2 system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:calc(100vw - 40px);box-sizing:border-box}
.l{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.b:focus-visible{outline:3px solid ${text};outline-offset:-6px}
.b svg{width:20px;height:20px;flex:none}
.u{flex:none;min-width:20px;padding:2px 6px;border-radius:10px;background:#fff;color:#000;border:1px solid #000;font-size:12px;box-sizing:border-box;text-align:center}
.u[hidden]{display:none}
.p{${v}:84px;width:380px;max-width:calc(100vw - 40px);height:min(var(--h,${600}px),calc(100vh - 104px));border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 24px 60px rgba(0,0,0,.3);transform-origin:${v} ${h};opacity:0;visibility:hidden;transform:${HIDDEN[config.animation]};transition:opacity .2s,transform .2s,visibility 0s .2s}
.p.o{opacity:1;visibility:visible;transform:none;transition:opacity .2s,transform .2s}
.p iframe{display:block;width:100%;height:100%;border:0}
@media (max-width:479.98px){.p{inset:0;width:100%;max-width:none;height:100%;border-radius:0}}
@media (prefers-reduced-motion:reduce){.p,.p.o{transition:none}}`;
}
