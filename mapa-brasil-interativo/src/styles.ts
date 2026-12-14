/**
 * CSS da biblioteca. Toda a aparência vem de variáveis CSS públicas (`--bm-*`) que você pode
 * sobrescrever em qualquer elemento ancestral — ex.: `#mapa { --bm-selected: #e11d48 }`.
 *
 * Variáveis: --bm-state, --bm-state-hover, --bm-selected, --bm-border, --bm-label, --bm-halo,
 * --bm-location, --bm-accent, --bm-ui-bg, --bm-ui-fg, --bm-font.
 */
export const STYLES_CSS = /* css */ `
.bm-root{
  --_state:var(--bm-state,#dfe8f1);
  --_state-hover:var(--bm-state-hover,#c2d6ea);
  --_selected:var(--bm-selected,#2f6fdd);
  --_border:var(--bm-border,#ffffff);
  --_label:var(--bm-label,#2f465d);
  --_halo:var(--bm-halo,rgba(255,255,255,.9));
  --_location:var(--bm-location,#0f9d58);
  --_accent:var(--bm-accent,#1e56b8);
  --_ui-bg:var(--bm-ui-bg,#ffffff);
  --_ui-fg:var(--bm-ui-fg,#1f2d3d);
  --_ui-line:var(--bm-ui-line,rgba(20,40,70,.16));
  position:relative;display:block;width:100%;aspect-ratio:var(--bm-aspect,1/1);max-height:100%;
  font:12px/1.35 var(--bm-font,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif);
  color:var(--_ui-fg);-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;
}
.bm-root[data-theme="dark"]{
  --_state:var(--bm-state,#263445);
  --_state-hover:var(--bm-state-hover,#38526f);
  --_selected:var(--bm-selected,#5b9bff);
  --_border:var(--bm-border,#121a24);
  --_label:var(--bm-label,#c9d5e3);
  --_halo:var(--bm-halo,rgba(18,26,36,.9));
  --_location:var(--bm-location,#34d399);
  --_accent:var(--bm-accent,#8ab8ff);
  --_ui-bg:var(--bm-ui-bg,#1b2530);
  --_ui-fg:var(--bm-ui-fg,#e6edf5);
  --_ui-line:var(--bm-ui-line,rgba(200,220,255,.18));
}
@media (prefers-color-scheme:dark){
  .bm-root[data-theme="auto"]{
    --_state:var(--bm-state,#263445);
    --_state-hover:var(--bm-state-hover,#38526f);
    --_selected:var(--bm-selected,#5b9bff);
    --_border:var(--bm-border,#121a24);
    --_label:var(--bm-label,#c9d5e3);
    --_halo:var(--bm-halo,rgba(18,26,36,.9));
    --_location:var(--bm-location,#34d399);
    --_accent:var(--bm-accent,#8ab8ff);
    --_ui-bg:var(--bm-ui-bg,#1b2530);
    --_ui-fg:var(--bm-ui-fg,#e6edf5);
    --_ui-line:var(--bm-ui-line,rgba(200,220,255,.18));
  }
}
.bm-svg{display:block;width:100%;height:100%;overflow:hidden;outline:none}
.bm-root.bm-zoomable .bm-svg{touch-action:none;cursor:grab}
.bm-root.bm-dragging .bm-svg,.bm-root.bm-dragging .bm-state{cursor:grabbing!important}

.bm-land{fill:var(--_border);stroke:var(--_border);stroke-width:2;stroke-linejoin:round;vector-effect:non-scaling-stroke;pointer-events:none}
.bm-state{
  fill:var(--bm-fill,var(--_state));stroke:var(--bm-stroke,var(--_border));stroke-width:1;stroke-linejoin:round;
  vector-effect:non-scaling-stroke;outline:none;transition:fill .15s ease,filter .15s ease;
}
.bm-root.bm-selectable .bm-state{cursor:pointer}
.bm-state:hover,.bm-state.bm-hover{fill:var(--bm-fill-hover,var(--_state-hover))}
.bm-state.bm-custom:hover{fill:var(--bm-fill);filter:brightness(1.1) saturate(1.05)}
.bm-state.bm-selected{fill:var(--_selected)}
.bm-state.bm-custom.bm-selected{fill:var(--bm-fill);filter:brightness(.92)}

.bm-hl{fill:none;vector-effect:non-scaling-stroke;pointer-events:none;stroke-linejoin:round}
.bm-hl-hover{stroke:var(--_accent);stroke-width:2}
.bm-hl-focus{stroke:var(--_accent);stroke-width:3}
.bm-hl-selected{stroke:var(--_selected);stroke-width:2.5}
.bm-hl-here{stroke:var(--_location);stroke-width:3}

.bm-labels{pointer-events:none;text-anchor:middle;dominant-baseline:central;font-weight:600;
  fill:var(--_label);stroke:var(--_halo);stroke-linejoin:round;paint-order:stroke fill;letter-spacing:.02em}
.bm-label.bm-on-dark{fill:#fff;stroke:rgba(0,0,0,.35)}

.bm-trail{fill:none;stroke:var(--_location);stroke-width:3;stroke-linecap:round;stroke-linejoin:round;
  vector-effect:non-scaling-stroke;opacity:.75;pointer-events:none}
.bm-acc{fill:var(--_location);fill-opacity:.16;stroke:var(--_location);stroke-opacity:.55;stroke-width:1;
  vector-effect:non-scaling-stroke;pointer-events:none}
.bm-me{pointer-events:none}
.bm-me-dot{fill:var(--_location);stroke:#fff;stroke-width:3}
.bm-me-pulse{fill:var(--_location);transform-box:fill-box;transform-origin:center;animation:bm-pulse 2.2s ease-out infinite}
.bm-me-heading{fill:var(--_location);fill-opacity:.9;stroke:#fff;stroke-width:1.5;stroke-linejoin:round}
@keyframes bm-pulse{from{transform:scale(.7);opacity:.45}to{transform:scale(2.6);opacity:0}}

.bm-marker{cursor:default}
.bm-marker.bm-clickable{cursor:pointer}
.bm-marker-pin{fill:var(--bm-marker,#e11d48);stroke:#fff;stroke-width:1.5;stroke-linejoin:round}
.bm-marker-dot{fill:#fff}
.bm-marker-label{fill:var(--_label);stroke:var(--_halo);stroke-width:3;paint-order:stroke fill;font-weight:600;
  font-size:11px;dominant-baseline:central}

.bm-controls{position:absolute;top:10px;right:10px;display:flex;flex-direction:column;gap:6px}
.bm-btn{
  width:34px;height:34px;padding:0;display:grid;place-items:center;border:1px solid var(--_ui-line);border-radius:9px;
  background:var(--_ui-bg);color:var(--_ui-fg);cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.12),0 4px 12px rgba(0,0,0,.08);
  transition:background .15s,color .15s,transform .1s;font:inherit;
}
.bm-btn:hover{background:color-mix(in srgb,var(--_ui-bg) 88%,var(--_accent))}
.bm-btn:active{transform:scale(.94)}
.bm-btn:focus-visible{outline:2px solid var(--_accent);outline-offset:2px}
.bm-btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.bm-btn[disabled]{opacity:.45;cursor:default}
.bm-btn.bm-on{color:var(--_location)}
.bm-btn.bm-active{color:#fff;background:var(--_location);border-color:transparent}
.bm-btn.bm-error{color:#fff;background:#d93025;border-color:transparent}
.bm-btn.bm-loading svg{animation:bm-spin 1.1s linear infinite;transform-origin:center}
@keyframes bm-spin{to{transform:rotate(360deg)}}

.bm-tooltip{
  position:absolute;left:0;top:0;z-index:3;max-width:240px;padding:8px 10px;border-radius:9px;pointer-events:none;
  background:rgba(16,24,38,.94);color:#f4f7fb;box-shadow:0 6px 20px rgba(0,0,0,.28);
  opacity:0;transform:translateY(4px);transition:opacity .12s ease,transform .12s ease;font-size:12px;
}
.bm-tooltip.bm-show{opacity:1;transform:none}
.bm-tooltip strong{display:block;font-size:13px;margin-bottom:1px}
.bm-tooltip span{display:block;opacity:.8}
.bm-tooltip span.bm-val{opacity:1;margin-top:3px;font-weight:600}

.bm-badge{
  position:absolute;left:10px;bottom:10px;max-width:calc(100% - 70px);display:none;align-items:center;gap:8px;
  padding:7px 11px;border-radius:999px;background:var(--_ui-bg);color:var(--_ui-fg);border:1px solid var(--_ui-line);
  box-shadow:0 1px 3px rgba(0,0,0,.12),0 4px 12px rgba(0,0,0,.08);font-size:12px;
}
.bm-badge.bm-show{display:flex}
.bm-badge::before{content:"";flex:none;width:9px;height:9px;border-radius:50%;background:var(--_location);box-shadow:0 0 0 3px color-mix(in srgb,var(--_location) 25%,transparent)}
.bm-badge.bm-warn::before{background:#d93025;box-shadow:0 0 0 3px rgba(217,48,37,.25)}
.bm-badge.bm-muted::before{background:#8b97a6;box-shadow:none}
.bm-badge .bm-sub{opacity:.7;white-space:nowrap}
.bm-badge .bm-txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

.bm-legend{position:absolute;right:10px;bottom:10px;width:170px;padding:8px 10px;border-radius:10px;background:var(--_ui-bg);
  border:1px solid var(--_ui-line);box-shadow:0 1px 3px rgba(0,0,0,.12);font-size:11px}
.bm-legend-title{font-weight:600;margin-bottom:5px}
.bm-legend-bar{height:8px;border-radius:4px}
.bm-legend-scale{display:flex;justify-content:space-between;margin-top:3px;opacity:.8}

.bm-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}

@media (prefers-reduced-motion:reduce){
  .bm-me-pulse,.bm-btn.bm-loading svg{animation:none}
  .bm-state,.bm-tooltip{transition:none}
}
`;
