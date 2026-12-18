const STYLE_ID = "odyn-devkit-style";

const CSS = `
.odyn-panel,
.odyn-rail-wrap,
.odyn-menu,
.odyn-pop,
.odyn-tip{
  --odyn-surface:#151516;
  --odyn-ink:#f3f3f3;
  --odyn-ink-muted:color-mix(in oklab,var(--odyn-ink) 66%,transparent);
  --odyn-ink-faint:color-mix(in oklab,var(--odyn-ink) 52%,transparent);
  --odyn-paper:#0b0b0c;
  --odyn-line:color-mix(in oklab,var(--odyn-ink) 10%,transparent);
  --odyn-fill:color-mix(in oklab,var(--odyn-ink) 5.5%,transparent);
  --odyn-fill-hover:color-mix(in oklab,var(--odyn-ink) 9%,transparent);
  --odyn-fill-bar:color-mix(in oklab,var(--odyn-ink) 9.5%,transparent);
  --odyn-fill-bar-active:color-mix(in oklab,var(--odyn-ink) 15%,transparent);
  --odyn-fill-strong:color-mix(in oklab,var(--odyn-ink) 14%,transparent);
  --odyn-focus:color-mix(in oklab,var(--odyn-ink) 58%,transparent);
  --odyn-spot:#e06d53;
  --odyn-shadow:0 12px 32px rgba(0,0,0,.42);
  --odyn-ease:cubic-bezier(.23,1,.32,1);
  --odyn-sans:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  --odyn-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
  --odyn-row-h:28px;
  --odyn-radius:7px;
  color-scheme:dark;
}

.odyn-panel[data-theme="light"],
.odyn-rail-wrap[data-theme="light"],
.odyn-menu[data-theme="light"],
.odyn-pop[data-theme="light"]{
  --odyn-surface:#f7f7f8;
  --odyn-ink:#141416;
  --odyn-paper:#ffffff;
  --odyn-shadow:0 12px 32px rgba(0,0,0,.14);
  color-scheme:light;
}

@media (prefers-color-scheme:light){
  .odyn-panel[data-theme="system"],
  .odyn-rail-wrap[data-theme="system"],
  .odyn-menu[data-theme="system"],
  .odyn-pop[data-theme="system"]{
    --odyn-surface:#f7f7f8;
    --odyn-ink:#141416;
    --odyn-paper:#ffffff;
    --odyn-shadow:0 12px 32px rgba(0,0,0,.14);
    color-scheme:light;
  }
}

.odyn-no-trans,.odyn-no-trans *{transition:none !important}

.odyn-panel,
.odyn-panel *,
.odyn-rail-wrap,
.odyn-rail-wrap *,
.odyn-menu,
.odyn-menu *,
.odyn-pop,
.odyn-pop *{
  box-sizing:border-box;
  -webkit-tap-highlight-color:transparent;
  touch-action:manipulation;
}

.odyn-panel{
  position:fixed;
  inset-block-start:16px;
  inset-inline-end:16px;
  z-index:3000;
  width:min(320px,calc(100vw - 24px));
  max-height:min(calc(100dvh - 32px - var(--devkit-dock,0px)),860px);
  display:flex;
  flex-direction:column;
  background:var(--odyn-surface);
  color:var(--odyn-ink);
  border-radius:12px;
  box-shadow:0 0 0 1px var(--odyn-line),var(--odyn-shadow);
  font:400 12px/1.35 var(--odyn-sans);
  font-variant-numeric:tabular-nums;
  -webkit-font-smoothing:antialiased;
  -moz-osx-font-smoothing:grayscale;
  user-select:none;
  -webkit-user-select:none;
  -webkit-touch-callout:none;
  overflow:hidden;
}
.odyn-panel[data-side="start"]{inset-inline-end:auto;inset-inline-start:16px}
.odyn-panel[data-dock="bottom"]{inset-block-start:auto;inset-block-end:calc(16px + var(--devkit-dock,0px))}

.odyn-panel[data-sheet-drag]{transition:none !important}
.odyn-grab{
  display:none;
  width:100%;
  height:18px;
  padding:0;
  border:0;
  background:transparent;
  align-items:center;
  justify-content:center;
  cursor:grab;
  touch-action:none;
  flex:none;
}
.odyn-grab:active{cursor:grabbing}
.odyn-grab:focus-visible{outline:none;box-shadow:inset 0 0 0 1.5px var(--odyn-focus)}
.odyn-grab::after{
  content:"";
  width:36px;
  height:4px;
  border-radius:2px;
  background:color-mix(in oklab,var(--odyn-ink) 26%,transparent);
  transition:background-color 140ms ease,width 160ms var(--odyn-ease);
}
.odyn-panel[data-sheet-drag] .odyn-grab::after{
  width:42px;
  background:color-mix(in oklab,var(--odyn-ink) 44%,transparent);
}

.odyn-panel-collapse{
  display:grid;
  grid-template-rows:1fr;
  flex:1;
  min-height:0;
  transition:grid-template-rows 220ms var(--odyn-ease);
}
.odyn-panel[data-folded] .odyn-panel-collapse{
  grid-template-rows:0fr;
  pointer-events:none;
}
.odyn-panel-clip{
  overflow:hidden;
  min-height:0;
  display:flex;
  flex-direction:column;
}

.odyn-top{
  display:flex;
  align-items:center;
  gap:4px;
  padding:5px 8px 5px 12px;
  border-bottom:1px solid var(--odyn-line);
  min-height:36px;
  flex:none;
  transition:border-color 160ms ease;
}
.odyn-panel[data-draggable] .odyn-top{cursor:grab;touch-action:none}
.odyn-panel[data-draggable] .odyn-top:active{cursor:grabbing}
.odyn-panel[data-folded] .odyn-top{border-bottom-color:transparent}
.odyn-title{
  margin:0;
  flex:1;
  min-width:0;
  font:600 12.5px/1.2 var(--odyn-sans);
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.odyn-board-select{
  flex:1;
  min-width:0;
  height:24px;
  border:0;
  border-radius:6px;
  background:var(--odyn-fill);
  color:var(--odyn-ink);
  font:500 11.5px/1 var(--odyn-sans);
  padding:0 8px;
  cursor:pointer;
}
.odyn-board-select:focus-visible{outline:none;box-shadow:0 0 0 1.5px var(--odyn-focus)}

.odyn-iconbtn{
  position:relative;
  flex:none;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  width:24px;
  height:24px;
  padding:0;
  border:0;
  border-radius:6px;
  background:transparent;
  color:var(--odyn-ink-muted);
  cursor:pointer;
  transition:background-color 140ms ease,color 140ms ease,transform 140ms var(--odyn-ease);
}
.odyn-iconbtn::before{
  content:"";
  position:absolute;
  inset:-4px;
}
.odyn-iconbtn svg{width:14px;height:14px;display:block}
.odyn-iconbtn:active{transform:scale(.97)}
.odyn-iconbtn:focus-visible{outline:none;box-shadow:0 0 0 1.5px var(--odyn-focus)}
.odyn-reset svg{transition:transform 300ms var(--odyn-ease)}
.odyn-fold svg{transition:transform 200ms var(--odyn-ease)}
.odyn-panel[data-folded] .odyn-fold svg{transform:rotate(-90deg)}

.odyn-btn{
  position:relative;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:5px;
  height:24px;
  padding:0 8px;
  border:0;
  border-radius:6px;
  background:var(--odyn-fill);
  color:var(--odyn-ink);
  font:500 11.5px/1 var(--odyn-sans);
  cursor:pointer;
  white-space:nowrap;
  transition:background-color 140ms ease,color 140ms ease,opacity 140ms ease,transform 140ms var(--odyn-ease);
}
.odyn-btn::before{
  content:"";
  position:absolute;
  inset:-4px -2px;
}
.odyn-btn:active{transform:scale(.97)}
.odyn-btn:focus-visible{outline:none;box-shadow:0 0 0 1.5px var(--odyn-focus)}
.odyn-btn[data-tone="primary"],.odyn-btn.odyn-save{background:var(--odyn-ink);color:var(--odyn-paper)}
.odyn-btn.odyn-save{min-width:50px}
.odyn-btn.odyn-copy{min-width:54px}
.odyn-btn:disabled{opacity:.38;cursor:default}
.odyn-btn svg{width:12px;height:12px;display:block;flex:none}
.odyn-glyph{display:inline-flex;align-items:center}
.odyn-glyph[hidden]{display:none}
.odyn-btn kbd{
  font:500 10px/1 var(--odyn-mono);
  opacity:.65;
  padding:2px 4px;
  border-radius:4px;
  background:var(--odyn-fill-strong);
}

.odyn-tools{
  display:flex;
  align-items:center;
  gap:6px;
  padding:7px 10px;
  border-bottom:1px solid var(--odyn-line);
  flex:none;
}
.odyn-find{
  flex:1;
  min-width:0;
  height:28px;
  border:1px solid transparent;
  border-radius:6px;
  background:var(--odyn-fill);
  color:var(--odyn-ink);
  font:inherit;
  padding:0 9px;
  outline:none;
  transition:border-color 140ms ease,background-color 140ms ease;
}
.odyn-find::placeholder{color:var(--odyn-ink-muted)}
.odyn-find:focus{border-color:var(--odyn-focus)}
.odyn-find::-webkit-search-cancel-button{-webkit-appearance:none}
.odyn-moved{
  font:400 11px/1 var(--odyn-mono);
  font-variant-numeric:tabular-nums;
  color:var(--odyn-ink-muted);
  white-space:nowrap;
}
.odyn-moved:empty{display:none}
.odyn-segmini{
  display:flex;
  flex:none;
  height:28px;
  border-radius:6px;
  background:var(--odyn-fill);
  overflow:hidden;
}
.odyn-segmini button{
  display:flex;
  align-items:center;
  justify-content:center;
  width:28px;
  height:28px;
  padding:0;
  border:0;
  background:none;
  color:var(--odyn-ink-muted);
  cursor:pointer;
  transition:background-color 140ms ease,color 140ms ease;
}
.odyn-segmini button+button{box-shadow:-1px 0 0 var(--odyn-line)}
.odyn-segmini button[aria-pressed="true"]{background:var(--odyn-fill-strong);color:var(--odyn-ink)}
.odyn-segmini button:focus-visible{outline:none;box-shadow:inset 0 0 0 1.5px var(--odyn-focus)}
.odyn-segmini svg{width:13px;height:13px;display:block}

.odyn-clock{
  display:flex;
  align-items:center;
  gap:4px;
  padding:5px 10px 5px 12px;
  border-bottom:1px solid var(--odyn-line);
  flex:none;
}
.odyn-clock-label{
  font:400 11.5px/1 var(--odyn-sans);
  color:var(--odyn-ink-muted);
  margin-inline-end:auto;
}

.odyn-scroll{
  overflow-y:auto;
  overscroll-behavior:contain;
  scrollbar-width:thin;
  scrollbar-color:color-mix(in oklab,var(--odyn-ink) 20%,transparent) transparent;
  display:flex;
  flex-direction:column;
  flex:1;
  min-height:0;
}
.odyn-scroll[data-more]{
  mask-image:linear-gradient(to bottom,#000 calc(100% - 18px),transparent 100%);
  -webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - 18px),transparent 100%);
}

.odyn-empty{
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap:8px;
  padding:20px 16px;
  text-align:center;
  color:var(--odyn-ink-muted);
  font:400 12px/1.4 var(--odyn-sans);
}
.odyn-empty[hidden]{display:none}
.odyn-empty p{margin:0;text-wrap:pretty}

.odyn-card{
  flex:none;
  border-top:1px solid var(--odyn-line);
}
.odyn-card[data-empty]{display:none}
.odyn-head{
  display:flex;
  align-items:center;
  gap:6px;
  width:100%;
  min-height:30px;
  padding:6px 10px 6px 12px;
  border:0;
  background:transparent;
  color:var(--odyn-ink);
  font:600 12px/1.2 var(--odyn-sans);
  text-align:left;
  cursor:pointer;
  transition:background-color 140ms ease;
}
.odyn-head:active{background:var(--odyn-fill-strong)}
.odyn-head:focus-visible{outline:none;box-shadow:inset 0 0 0 1.5px var(--odyn-focus)}
.odyn-head svg{width:13px;height:13px;color:var(--odyn-ink-muted);flex:none}
.odyn-head-title{white-space:nowrap}
.odyn-sum{
  flex:1;
  min-width:0;
  text-align:right;
  font:400 11px/1 var(--odyn-mono);
  font-variant-numeric:tabular-nums;
  color:var(--odyn-ink-muted);
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
  opacity:0;
  transition:opacity 160ms ease;
}
.odyn-card[data-collapsed] .odyn-sum{opacity:1}
.odyn-chev{transition:transform 200ms var(--odyn-ease)}
.odyn-card[data-collapsed] .odyn-chev{transform:rotate(-90deg)}

.odyn-collapse{
  display:grid;
  grid-template-rows:1fr;
  transition:grid-template-rows 200ms var(--odyn-ease),opacity 160ms ease;
}
.odyn-card[data-collapsed] .odyn-collapse{
  grid-template-rows:0fr;
  opacity:0;
  pointer-events:none;
}
.odyn-collapse-clip{
  overflow:hidden;
  min-height:0;
}
.odyn-body{
  display:flex;
  flex-direction:column;
  gap:4px;
  padding:2px 10px 10px;
}

.odyn-slider-wrap[data-hidden],
.odyn-bar-row[data-hidden],
.odyn-row[data-hidden],
.odyn-slot[data-hidden],
.odyn-tiles[data-hidden],
.odyn-actions[data-hidden],
.odyn-note[data-hidden]{display:none}

.odyn-slot{min-width:0}

.odyn-slider-wrap{
  position:relative;
  height:var(--odyn-row-h);
}
.odyn-slider{
  position:absolute;
  top:0;
  left:0;
  width:100%;
  height:100%;
  display:flex;
  align-items:center;
  gap:8px;
  padding:0 10px;
  border-radius:var(--odyn-radius);
  background:var(--odyn-fill);
  cursor:ew-resize;
  touch-action:pan-y;
  overflow:hidden;
  outline:none;
  transition:background-color 140ms ease,transform 220ms var(--odyn-ease);
}
.odyn-slider[data-dragging],
.odyn-slider[data-dragging] *{
  touch-action:none;
  transition:background-color 140ms ease;
}
.odyn-slider:focus-visible{
  box-shadow:inset 0 0 0 1.5px var(--odyn-focus);
}
.odyn-slider-marks{
  position:absolute;
  inset:0;
  pointer-events:none;
}
.odyn-slider-mark{
  position:absolute;
  top:50%;
  width:1px;
  height:6px;
  border-radius:1px;
  transform:translate(-50%,-50%);
  background:transparent;
  transition:background-color 180ms ease;
}
.odyn-slider[data-dragging] .odyn-slider-mark{
  background:color-mix(in oklab,var(--odyn-ink) 16%,transparent);
}
.odyn-slider-fill{
  position:absolute;
  top:0;
  bottom:0;
  left:calc(var(--lo,0) * 100%);
  width:calc((var(--hi,0) - var(--lo,0)) * 100%);
  background:var(--odyn-fill-bar);
  pointer-events:none;
  transition:background-color 140ms ease;
}
.odyn-slider-origin{
  position:absolute;
  top:50%;
  width:1px;
  height:10px;
  border-radius:1px;
  transform:translate(-50%,-50%);
  background:color-mix(in oklab,var(--odyn-ink) 20%,transparent);
  pointer-events:none;
}
.odyn-slider[data-jump] .odyn-slider-fill,
.odyn-slider[data-jump] .odyn-slider-handle{
  transition:left 160ms var(--odyn-ease),width 160ms var(--odyn-ease),opacity 140ms ease,background-color 140ms ease;
}
.odyn-slider[data-dragging] .odyn-slider-fill{
  background:var(--odyn-fill-bar-active);
}
.odyn-slider-handle{
  position:absolute;
  top:50%;
  left:clamp(3px,calc(var(--p,0) * 100%),calc(100% - 3px));
  width:2.5px;
  height:14px;
  border-radius:1.5px;
  background:var(--odyn-ink);
  transform:translate(-50%,-50%) scaleX(.4);
  opacity:0;
  pointer-events:none;
  transition:opacity 150ms ease,transform 160ms var(--odyn-ease);
}
.odyn-slider-handle[data-dodge]{
  transform:translate(-50%,-50%) scale(.75);
}
.odyn-slider[data-dragging] .odyn-slider-handle{
  opacity:.92;
  transform:translate(-50%,-50%) scaleX(1);
}
.odyn-slider[data-dragging] .odyn-slider-handle[data-dodge]{
  opacity:.16;
  transform:translate(-50%,-50%) scale(.75);
}
.odyn-slider[data-dragging] .odyn-slider-lab{
  color:var(--odyn-ink);
}
.odyn-slider-lab{
  position:relative;
  display:flex;
  align-items:center;
  gap:5px;
  min-width:0;
  color:var(--odyn-ink-muted);
  font:400 12px/1 var(--odyn-sans);
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
  pointer-events:none;
  transition:color 140ms ease;
}
.odyn-slider-lab::before,
.odyn-bar-lab::before,
.odyn-lab::before{
  content:"";
  width:4px;
  height:4px;
  border-radius:1px;
  background:var(--odyn-ink);
  flex:none;
  display:none;
}
.odyn-slider-wrap[data-changed] .odyn-slider-lab,
.odyn-bar-row[data-changed] .odyn-bar-lab,
.odyn-row[data-changed] .odyn-lab{
  color:var(--odyn-ink);
}
.odyn-slider-wrap[data-changed] .odyn-slider-lab::before,
.odyn-bar-row[data-changed] .odyn-bar-lab::before,
.odyn-row[data-changed] .odyn-lab::before{
  display:block;
}
.odyn-slider-val{
  position:relative;
  margin-inline-start:auto;
  display:inline-flex;
  align-items:baseline;
  gap:.5px;
  padding:2px 5px;
  margin-inline-end:-5px;
  border-radius:4px;
  font:500 12px/1 var(--odyn-sans);
  font-variant-numeric:tabular-nums;
  color:var(--odyn-ink);
  cursor:text;
  flex:none;
  transition:background-color 140ms ease,color 140ms ease;
}
.odyn-slider-val[hidden]{display:none}
.odyn-slider-unit{
  color:var(--odyn-ink-faint);
  font-weight:400;
  font-size:11.5px;
}
.odyn-ms{
  margin-inline-start:5px;
  font:400 11px/1 var(--odyn-sans);
  font-variant-numeric:tabular-nums;
  color:var(--odyn-ink-faint);
  white-space:nowrap;
}
.odyn-slider-edit{
  position:relative;
  margin-inline-start:auto;
  width:56px;
  height:20px;
  border-radius:4px;
  background:color-mix(in oklab,var(--odyn-paper) 65%,transparent);
  box-shadow:inset 0 0 0 1px var(--odyn-focus);
  overflow:hidden;
  flex:none;
}
.odyn-slider-edit[hidden]{display:none}
.odyn-slider-input{
  width:100%;
  height:100%;
  border:0;
  padding:0 5px;
  margin:0;
  background:transparent;
  color:var(--odyn-ink);
  font:500 12px/1 var(--odyn-sans);
  font-variant-numeric:tabular-nums;
  text-align:right;
  outline:none;
}

.odyn-bar-row{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:8px;
  width:100%;
  height:var(--odyn-row-h);
  padding:0 10px;
  border:0;
  border-radius:var(--odyn-radius);
  background:var(--odyn-fill);
  color:var(--odyn-ink);
  font:400 12px/1 var(--odyn-sans);
  cursor:pointer;
  min-width:0;
  transition:background-color 140ms ease;
}
.odyn-bar-row:active:not(:disabled){background:var(--odyn-fill-strong)}
.odyn-bar-row:focus-visible{
  outline:none;
  box-shadow:inset 0 0 0 1.5px var(--odyn-focus);
}
.odyn-bar-row:disabled{opacity:.42;cursor:default}
.odyn-bar-lab{
  display:flex;
  align-items:center;
  gap:5px;
  min-width:0;
  color:var(--odyn-ink-muted);
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
  transition:color 140ms ease;
}

.odyn-pick-val{
  display:inline-flex;
  align-items:center;
  gap:5px;
  min-width:0;
  font:400 12px/1 var(--odyn-sans);
  color:var(--odyn-ink);
}
.odyn-pick-val span{
  min-width:0;
  overflow:hidden;
  text-overflow:ellipsis;
  white-space:nowrap;
}
.odyn-pick-val svg{width:13px;height:13px;color:var(--odyn-ink-muted);flex:none}

.odyn-color-right{
  display:inline-flex;
  align-items:center;
  gap:6px;
  min-width:0;
}
.odyn-chip{
  width:14px;
  height:14px;
  border-radius:4px;
  background:var(--c,#888);
  box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--odyn-ink) 22%,transparent);
  flex:none;
}
.odyn-color-name{
  font:400 12px/1 var(--odyn-sans);
  overflow:hidden;
  text-overflow:ellipsis;
  white-space:nowrap;
}
.odyn-color-code{
  font:400 10.5px/1 var(--odyn-mono);
  font-variant-numeric:tabular-nums;
  color:var(--odyn-ink-faint);
}

.odyn-toggle-row[aria-checked="true"] .odyn-bar-lab{color:var(--odyn-ink)}
.odyn-switch-track{
  position:relative;
  width:28px;
  height:16px;
  border-radius:4px;
  background:color-mix(in oklab,var(--odyn-ink) 16%,transparent);
  flex:none;
  transition:background-color 160ms ease;
}
.odyn-switch-thumb{
  position:absolute;
  top:2px;
  left:2px;
  width:12px;
  height:12px;
  border-radius:2.5px;
  background:var(--odyn-ink-muted);
  transition:transform 180ms var(--odyn-ease),background-color 160ms ease;
}
.odyn-toggle-row[aria-checked="true"] .odyn-switch-track{background:var(--odyn-ink)}
.odyn-toggle-row[aria-checked="true"] .odyn-switch-thumb{
  transform:translateX(12px);
  background:var(--odyn-paper);
}

.odyn-row{
  display:grid;
  grid-template-columns:minmax(60px,auto) minmax(0,1fr);
  align-items:center;
  gap:8px;
  min-height:var(--odyn-row-h);
}
.odyn-lab{
  display:flex;
  align-items:center;
  gap:5px;
  padding-inline-start:10px;
  min-width:0;
  color:var(--odyn-ink-muted);
  font:400 12px/1.2 var(--odyn-sans);
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
  cursor:default;
}

.odyn-seg{
  position:relative;
  display:flex;
  gap:2px;
  padding:2px;
  height:var(--odyn-row-h);
  border-radius:var(--odyn-radius);
  background:var(--odyn-fill);
  min-width:0;
}
.odyn-seg-pill{
  position:absolute;
  top:2px;
  bottom:2px;
  left:2px;
  border-radius:5px;
  background:var(--odyn-fill-strong);
  pointer-events:none;
  z-index:0;
  opacity:0;
  transition:transform 200ms var(--odyn-ease),width 200ms var(--odyn-ease),opacity 140ms ease;
}
.odyn-seg-pill[data-instant]{transition:none}
.odyn-seg button{
  position:relative;
  z-index:1;
  flex:1;
  min-width:0;
  height:100%;
  padding:0 5px;
  border:0;
  border-radius:5px;
  background:transparent;
  color:var(--odyn-ink-muted);
  font:500 11.5px/1 var(--odyn-sans);
  white-space:nowrap;
  cursor:pointer;
  transition:color 140ms ease;
}
.odyn-seg button[aria-checked="true"]{
  color:var(--odyn-ink);
}
.odyn-seg button[aria-pressed="true"]{
  background:var(--odyn-fill-strong);
  color:var(--odyn-ink);
}
.odyn-seg button[aria-pressed="mixed"]{
  background:var(--odyn-fill);
  color:var(--odyn-ink);
}
.odyn-seg button:focus-visible{
  outline:none;
  box-shadow:inset 0 0 0 1.5px var(--odyn-focus);
}
.odyn-seg button:disabled{opacity:.38;cursor:default}

.odyn-menu,.odyn-pop{
  position:fixed;
  z-index:3200;
  background:var(--odyn-surface);
  color:var(--odyn-ink);
  border-radius:10px;
  box-shadow:0 0 0 1px var(--odyn-line),var(--odyn-shadow);
  padding:4px;
  font:400 12px/1.3 var(--odyn-sans);
  outline:none;
  max-height:min(320px,calc(100dvh - 24px));
  overflow-y:auto;
}
.odyn-menu [role="option"]{
  display:flex;
  align-items:center;
  gap:8px;
  min-height:28px;
  padding:4px 8px;
  border-radius:6px;
  cursor:pointer;
}
.odyn-menu [role="option"][data-active]{background:var(--odyn-fill-strong)}
.odyn-menu [role="option"][aria-disabled="true"]{opacity:.4;cursor:default}
.odyn-menu .odyn-opt-note{margin-inline-start:auto;font-size:10.5px;color:var(--odyn-ink-muted)}
.odyn-menu .odyn-tick{width:13px;height:13px;margin-inline-start:auto;opacity:0}
.odyn-menu [role="option"][aria-selected="true"] .odyn-tick{opacity:1}
.odyn-menu hr{border:0;border-top:1px solid var(--odyn-line);margin:4px 0}
.odyn-menu .odyn-act svg{width:13px;height:13px}

.odyn-pop{width:224px;padding:8px;display:flex;flex-direction:column;gap:8px}
.odyn-swatches{display:grid;grid-template-columns:repeat(6,1fr);gap:5px}
.odyn-swatch{
  aspect-ratio:1;
  border:0;
  border-radius:5px;
  background:var(--c,#888);
  box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--odyn-ink) 20%,transparent);
  cursor:pointer;
}
.odyn-swatch[aria-checked="true"]{box-shadow:0 0 0 2px var(--odyn-surface),0 0 0 3.5px var(--odyn-ink)}
.odyn-swatch:focus-visible{outline:none;box-shadow:0 0 0 2px var(--odyn-surface),0 0 0 3.5px var(--odyn-focus)}
.odyn-pop-name{font-size:11px;color:var(--odyn-ink-muted)}
.odyn-hexrow{display:flex;align-items:center;gap:6px}
.odyn-hexrow label{
  flex:1;
  display:flex;
  align-items:center;
  gap:4px;
  height:28px;
  padding:0 8px;
  border-radius:6px;
  background:var(--odyn-fill);
  box-shadow:inset 0 0 0 1px var(--odyn-line);
  font:400 11.5px/1 var(--odyn-mono);
}
.odyn-hexrow label:focus-within{box-shadow:inset 0 0 0 1.5px var(--odyn-focus)}
.odyn-hexrow input[type="text"]{
  width:100%;
  border:0;
  background:transparent;
  color:var(--odyn-ink);
  font:inherit;
  outline:none;
}
.odyn-wheel{
  width:28px;
  height:28px;
  border-radius:6px;
  overflow:hidden;
  box-shadow:inset 0 0 0 1px var(--odyn-line);
  flex:none;
}
.odyn-wheel:focus-within{box-shadow:0 0 0 2px var(--odyn-focus)}
.odyn-wheel input{width:150%;height:150%;margin:-25%;border:0;padding:0;background:none;cursor:pointer}

.odyn-tiles{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:5px;
}
.odyn-tile{
  display:flex;
  flex-direction:column;
  gap:4px;
  padding:4px;
  border:0;
  border-radius:7px;
  background:var(--odyn-fill);
  box-shadow:inset 0 0 0 1px var(--odyn-line);
  color:var(--odyn-ink);
  font:400 11px/1.2 var(--odyn-sans);
  text-align:left;
  cursor:pointer;
  transition:box-shadow 140ms ease,background-color 140ms ease,transform 140ms var(--odyn-ease);
}
.odyn-tile:active{transform:scale(.97)}
.odyn-tile[aria-pressed="true"]{box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--odyn-ink) 44%,transparent)}
.odyn-tile:focus-visible{outline:none;box-shadow:0 0 0 1.5px var(--odyn-focus)}
.odyn-tile-shot{
  position:relative;
  display:block;
  width:100%;
  aspect-ratio:var(--odyn-tile-aspect,16/10);
  border-radius:4px;
  overflow:hidden;
  background:var(--odyn-paper);
}
.odyn-tile-shot[data-clear]{
  background-color:var(--odyn-paper);
  background-image:
    linear-gradient(45deg,var(--odyn-fill-strong) 25%,transparent 25%),
    linear-gradient(-45deg,var(--odyn-fill-strong) 25%,transparent 25%),
    linear-gradient(45deg,transparent 75%,var(--odyn-fill-strong) 75%),
    linear-gradient(-45deg,transparent 75%,var(--odyn-fill-strong) 75%);
  background-size:10px 10px;
  background-position:0 0,0 5px,5px -5px,-5px 0;
}
.odyn-tile-shot img{
  position:absolute;
  inset:0;
  width:100%;
  height:100%;
  object-fit:cover;
  opacity:0;
}
.odyn-tile-shot img[data-on]{opacity:1}
.odyn-tile-shot img[data-under]{opacity:1}
.odyn-tile-shot img[data-fade]{transition:opacity 200ms ease}
.odyn-tile-check{
  position:absolute;
  top:5px;
  right:5px;
  width:16px;
  height:16px;
  border-radius:4px;
  background:var(--odyn-ink);
  color:var(--odyn-paper);
  display:flex;
  align-items:center;
  justify-content:center;
  opacity:0;
  transform:scale(.85);
  transition:opacity 140ms ease,transform 160ms var(--odyn-ease);
}
.odyn-tile-check svg{width:10px;height:10px;display:block}
.odyn-tile[aria-pressed="true"] .odyn-tile-check{opacity:1;transform:scale(1)}
.odyn-tile-name{padding:0 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

.odyn-actions{display:flex;flex-wrap:wrap;gap:6px}
.odyn-actions .odyn-btn{flex:1;height:28px}
.odyn-actions .odyn-btn::before{inset:-4px 0}
.odyn-sticky-foot{
  flex:none;
  padding:8px 10px;
  border-top:1px solid var(--odyn-line);
  background:var(--odyn-surface);
}
.odyn-spin{
  display:none;
  width:12px;
  height:12px;
  border-radius:50%;
  border:1.5px solid currentColor;
  border-right-color:transparent;
  animation:odyn-spin .7s linear infinite;
}
.odyn-btn .odyn-btn-done{display:none}
.odyn-btn[data-state="busy"] .odyn-btn-icon{display:none}
.odyn-btn[data-state="busy"] .odyn-spin{display:inline-block}
.odyn-btn[data-state="done"] .odyn-btn-icon{display:none}
.odyn-btn[data-state="done"] .odyn-btn-done{display:block}
@keyframes odyn-spin{to{transform:rotate(360deg)}}

.odyn-note{
  margin:0;
  font:400 11px/1.4 var(--odyn-sans);
  color:var(--odyn-ink-muted);
  display:flex;
  flex-direction:column;
  gap:2px;
}
.odyn-note-warn{color:var(--odyn-spot)}

.odyn-status{
  margin:0;
  padding:6px 12px;
  font:400 11px/1.3 var(--odyn-sans);
  color:var(--odyn-ink-muted);
  border-top:1px solid var(--odyn-line);
  flex:none;
}
.odyn-status:empty{display:none}
.odyn-status[data-tone="warn"]{color:var(--odyn-spot)}

.odyn-foot{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:8px;
  padding:7px 12px;
  border-top:1px solid var(--odyn-line);
  font:400 11px/1.2 var(--odyn-sans);
  color:var(--odyn-ink-muted);
  flex:none;
}
.odyn-foot:empty{display:none}
.odyn-foot a{color:var(--odyn-ink);text-decoration:none}

.odyn-sr{
  position:absolute;
  width:1px;
  height:1px;
  overflow:hidden;
  clip-path:inset(50%);
  white-space:nowrap;
}

.odyn-tip{
  position:fixed;
  z-index:3400;
  display:inline-flex;
  align-items:center;
  gap:6px;
  padding:5px 8px;
  border-radius:6px;
  background:var(--odyn-ink);
  color:var(--odyn-paper);
  font:500 11px/1.1 var(--odyn-sans);
  pointer-events:none;
  box-shadow:0 6px 18px rgba(0,0,0,.32);
  white-space:nowrap;
}
.odyn-tip[hidden]{display:none}
.odyn-tip kbd{
  font:500 10px/1 var(--odyn-mono);
  opacity:.72;
  padding:1px 4px;
  border-radius:3px;
  background:rgba(128,128,128,.26);
}

.odyn-rail-wrap{
  position:fixed;
  inset-block-start:16px;
  inset-inline-end:344px;
  z-index:2990;
  display:flex;
  flex-direction:column;
  gap:6px;
}
.odyn-rail{
  display:flex;
  flex-direction:column;
  gap:2px;
  padding:4px;
  border-radius:10px;
  background:var(--odyn-surface);
  box-shadow:0 0 0 1px var(--odyn-line),var(--odyn-shadow);
}
.odyn-rail button{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  width:30px;
  height:30px;
  padding:0;
  border:0;
  border-radius:6px;
  background:transparent;
  color:var(--odyn-ink-muted);
  cursor:pointer;
  transition:background-color 140ms ease,color 140ms ease,transform 140ms var(--odyn-ease);
}
.odyn-rail button svg{width:15px;height:15px;display:block}
.odyn-rail button[aria-checked="true"],
.odyn-rail button[aria-pressed="true"]{background:var(--odyn-fill-strong);color:var(--odyn-ink)}
.odyn-rail button:active{transform:scale(.97)}
.odyn-rail button:focus-visible{outline:none;box-shadow:0 0 0 1.5px var(--odyn-focus)}

@media (hover:hover) and (pointer:fine){
  .odyn-iconbtn:hover{background:var(--odyn-fill);color:var(--odyn-ink)}
  .odyn-btn:hover:not(:disabled){background:var(--odyn-fill-strong)}
  .odyn-btn[data-tone="primary"]:hover:not(:disabled),
  .odyn-btn.odyn-save:hover:not(:disabled){background:var(--odyn-ink);opacity:.88}
  .odyn-head:hover{background:var(--odyn-fill)}
  .odyn-slider:hover{background:var(--odyn-fill-hover)}
  .odyn-slider:hover .odyn-slider-lab{color:var(--odyn-ink)}
  .odyn-slider:hover .odyn-slider-mark{background:color-mix(in oklab,var(--odyn-ink) 14%,transparent)}
  .odyn-slider:hover .odyn-slider-handle:not([data-dodge]){opacity:.6;transform:translate(-50%,-50%) scaleX(1)}
  .odyn-slider:hover .odyn-slider-handle[data-dodge]{opacity:.14}
  .odyn-slider-val:hover{background:color-mix(in oklab,var(--odyn-ink) 10%,transparent)}
  .odyn-bar-row:hover:not(:disabled){background:var(--odyn-fill-hover)}
  .odyn-rail button:hover{background:var(--odyn-fill);color:var(--odyn-ink)}
}

@media (hover:none),(pointer:coarse){
  .odyn-find,.odyn-board-select,.odyn-hexrow input[type="text"],.odyn-slider-input{font-size:16px}
  .odyn-hexrow label{height:34px}
  .odyn-wheel{width:34px;height:34px}
  .odyn-slider-edit{width:72px;height:26px}
  .odyn-slider-input{padding:0 6px}
  .odyn-menu [role="option"]{min-height:38px}
}

@media (max-width:560px){
  .odyn-panel{--odyn-row-h:30px}
  .odyn-panel,
  .odyn-panel[data-side="start"],
  .odyn-panel[data-dock="bottom"]{
    inset-block-start:auto;
    inset-block-end:var(--devkit-dock,0px);
    inset-inline:0;
    width:auto;
    max-height:calc(58dvh + 32px);
    border-radius:16px 16px 0 0;
    padding-bottom:calc(env(safe-area-inset-bottom) + 32px);
    margin-bottom:-32px;
    transform:translateY(0);
    transition:transform 280ms cubic-bezier(.32,.72,0,1);
    will-change:transform;
  }
  .odyn-panel[data-folded]{
    transform:translateY(calc(100% - 54px - env(safe-area-inset-bottom) - 32px));
  }
  .odyn-panel[data-folded] .odyn-panel-collapse{
    grid-template-rows:1fr;
  }
  .odyn-panel-collapse{
    transition:none;
  }
  .odyn-grab{display:flex}
  .odyn-top{min-height:36px;padding-top:2px;touch-action:none}
  .odyn-iconbtn{width:28px;height:28px}
  .odyn-iconbtn::before{inset:-6px}
  .odyn-btn{height:26px}
  .odyn-btn::before{inset:-6px -2px}
  .odyn-actions .odyn-btn{height:32px}
  .odyn-find{height:32px}
  .odyn-segmini{height:32px}
  .odyn-segmini button{width:32px;height:32px}
  .odyn-body{gap:5px}
  .odyn-rail-wrap{
    inset-block-start:max(10px,env(safe-area-inset-top));
    inset-block-end:auto;
    inset-inline-end:8px;
  }
  .odyn-rail{padding:3px}
  .odyn-rail button{width:34px;height:34px}
}

@media (prefers-reduced-motion:reduce){
  .odyn-panel,.odyn-panel-collapse,.odyn-collapse,.odyn-seg-pill,.odyn-iconbtn,.odyn-reset svg,.odyn-btn,.odyn-fold svg,.odyn-chev,.odyn-sum,.odyn-slider,.odyn-slider-fill,.odyn-slider-handle,.odyn-slider-mark,.odyn-switch-track,.odyn-switch-thumb,.odyn-rail button,.odyn-tile-shot img[data-fade],.odyn-tile-check{transition:none}
}
`;

export function injectDevkitStyle() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}
