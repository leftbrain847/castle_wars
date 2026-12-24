// The HUD's look: moulded plastic in your own colour over quiet daylight ground. System fonts only.
export const CSS = `
.cw-ui{position:absolute;inset:0;overflow:hidden;overflow:clip;pointer-events:none;color:#f4f6f3;
 font:500 16px/1.35 ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
 -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;
 --t:max(10px,env(safe-area-inset-top));--b:max(12px,env(safe-area-inset-bottom));--l:max(12px,env(safe-area-inset-left));--r:max(12px,env(safe-area-inset-right));
 --lift:0 1px 0 rgba(255,255,255,.14) inset,0 6px 18px rgba(10,14,18,.28)}
.cw-ui *{box-sizing:border-box;margin:0}.cw-ui [hidden]{display:none!important}
.cw-ui button{font:inherit;color:inherit;border:0;background:none;padding:0;pointer-events:auto;touch-action:manipulation;cursor:pointer}
.cw-ui button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.cw-card{background:var(--panel);border-radius:18px;box-shadow:var(--lift);pointer-events:auto}
.cw-ui .cw-go{min-height:54px;padding:0 22px;border-radius:16px;font-weight:700;font-size:18px;color:var(--on-team);
 background:linear-gradient(180deg,var(--team-lit),var(--team) 34%);box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 -3px 0 var(--team-deep) inset,0 4px 12px rgba(10,14,18,.3)}
.cw-ui .cw-go:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(255,255,255,.2) inset,0 -1px 0 var(--team-deep) inset}
.cw-ui .cw-go[disabled]{background:rgba(255,255,255,.12);color:rgba(255,255,255,.62);box-shadow:none;transform:none;cursor:default}
.cw-ui .cw-soft{min-height:48px;padding:0 16px;border-radius:14px;background:rgba(255,255,255,.12);font-weight:600}
.cw-ui .cw-soft:active{background:rgba(255,255,255,.2)}
.cw-ui h1{font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-.01em;text-wrap:balance}
.cw-ui h2{font-size:20px;line-height:1.2;font-weight:750}
.cw-dim{color:rgba(244,246,243,.74)}
.cw-num{font-variant-numeric:tabular-nums}

/* colour pick */
.cw-choose{position:absolute;inset:0;z-index:6;pointer-events:auto;display:flex;flex-direction:column;align-items:center;
 padding:calc(var(--t) + 14px) var(--r) calc(var(--b) + 6px) var(--l);background:radial-gradient(120% 62% at 50% 38%,var(--panel-up),var(--panel) 72%)}
.cw-choose h1{text-align:center}
.cw-stage{flex:1;min-height:0;width:100%;max-width:520px;display:flex;align-items:flex-end;justify-content:center;gap:2%;padding:10px 0 18px}
.cw-stage .toy{height:min(100%,620px);width:auto;max-width:70%}
.cw-stage .foe{height:min(42%,230px);max-width:30%;transform:scaleX(-1)}
.toy{--fig:var(--team);--fig-lit:var(--team-lit);--fig-deep:var(--team-deep)}
.toy.foe{--fig:var(--foe);--fig-lit:var(--foe-lit);--fig-deep:color-mix(in srgb,var(--foe) 62%,#0b0e12)}
/* the picks hang on a plastic frame, the way toy soldiers come in the box */
.cw-sprue{position:relative;display:grid;grid-template-columns:repeat(6,1fr);gap:0;width:100%;max-width:440px;padding-top:15px;margin-bottom:10px}
.cw-sprue::before{content:"";position:absolute;left:0;right:0;top:0;height:9px;border-radius:5px;background:linear-gradient(180deg,var(--team-lit),var(--team) 45%,var(--team-deep))}
.cw-ui .cw-pick{position:relative;height:72px;display:grid;place-items:center}
.cw-pick::before{content:"";position:absolute;top:-8px;left:50%;width:6px;height:16px;margin-left:-3px;background:var(--team)}
.cw-pick i{width:44px;height:44px;border-radius:50%;background:radial-gradient(circle at 34% 28%,color-mix(in srgb,var(--c) 55%,#fff),var(--c) 46%,color-mix(in srgb,var(--c) 66%,#0b0e12));box-shadow:0 3px 8px rgba(0,0,0,.35)}
.cw-pick[aria-checked=true] i{outline:3px solid #fff;outline-offset:3px}
.cw-choose .cw-name{margin-bottom:14px;text-align:center}
.cw-choose .cw-acts{width:100%;max-width:440px;display:grid;gap:10px}

/* choose your ground */
.cw-top{position:absolute;left:var(--l);right:var(--r);top:var(--t);text-align:center;text-shadow:0 1px 10px rgba(12,16,20,.85),0 0 2px rgba(12,16,20,.8)}
.cw-site{position:absolute;left:var(--l);right:var(--r);bottom:var(--b);margin:0 auto;max-width:460px;padding:14px 16px 16px;display:grid;gap:12px}
.cw-facts{display:grid;gap:7px}
.cw-fact{display:grid;grid-template-columns:72px 1fr auto 64px;gap:10px;align-items:center;min-height:22px;font-size:15px}
.cw-fact b{font-weight:650}
.cw-bar{height:8px;border-radius:4px;background:rgba(255,255,255,.14);overflow:hidden}
.cw-bar i{display:block;height:100%;width:100%;border-radius:4px;background:var(--team-lit);transform-origin:0 50%;transform:scaleX(var(--v,0));transition:transform .18s ease-out}
.cw-row{display:flex;gap:10px}.cw-row .cw-go{flex:1}.cw-row button{white-space:nowrap}

.cw-pin{position:absolute;left:0;top:0;pointer-events:none;will-change:transform}
.cw-sitepin{width:44px;height:58px;margin:-56px 0 0 -22px;filter:drop-shadow(0 4px 5px rgba(0,0,0,.4))}

.cw-i{width:24px;height:24px;display:block;flex:none}
/* squads */
.cw-field{position:absolute;inset:0}
.cw-squads{position:absolute;left:0;right:0;bottom:0;padding-bottom:var(--b);display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.cw-strip{display:flex;width:max-content;max-width:100%;gap:8px;overflow-x:auto;padding:8px var(--r) 12px var(--l);margin-bottom:-8px;pointer-events:auto;touch-action:pan-x;scrollbar-width:none;overscroll-behavior:contain}
.cw-strip::-webkit-scrollbar{display:none}
.cw-ui .cw-squad{position:relative;flex:none;width:82px;min-height:82px;padding:8px 6px 7px;border-radius:16px;display:grid;justify-items:center;gap:1px;background:var(--panel);box-shadow:var(--lift);transition:transform .14s ease-out}
.cw-squad b{font-size:19px;line-height:1.1;font-weight:750}.cw-squad span:not(.cw-bar){font-size:12px;line-height:1.25;white-space:nowrap}
.cw-squad .cw-bar{width:54px;height:5px;margin-top:3px}
.cw-sign{position:absolute;top:6px;right:6px;width:19px;height:19px;border-radius:50%;display:grid;place-items:center;background:#f4f6f3;color:#12161b}.cw-sign:empty{display:none}.cw-sign .cw-i{width:12px;height:12px}.cw-squad.fight .cw-sign{background:var(--foe);color:#fff}
.cw-squad.on{background:linear-gradient(180deg,var(--team-lit),var(--team) 34%);color:var(--on-team);transform:translateY(-5px)}
.cw-squad.on .cw-bar{background:rgba(10,14,18,.3)}.cw-squad.on .cw-bar i{background:var(--on-team)}
.cw-squad.fight:not(.on){box-shadow:var(--lift),0 0 0 2px var(--foe-lit)}.cw-squad.hurt span:not(.cw-bar){font-weight:750;text-decoration:underline}
.cw-ui .cw-everyone{width:58px;align-content:center;gap:4px}.cw-everyone b{font-size:15px}
.cw-orders{margin:0 var(--r) 0 var(--l);padding:8px 8px 8px 16px;display:flex;align-items:center;gap:8px;max-width:520px}
.cw-orders p{flex:1;font-weight:600;line-height:1.2;text-wrap:balance}.cw-orders button{display:flex;align-items:center;gap:8px;white-space:nowrap}
.cw-ui .cw-x{padding:0;width:48px;justify-content:center}.cw-x .cw-i{width:18px;height:18px}
.cw-sqpin{width:32px;height:32px;margin:-32px 0 0 -16px;border-radius:50%;display:grid;place-items:center;color:var(--on-team);
 background:radial-gradient(circle closest-side,var(--team) 76%,transparent 78%),conic-gradient(#fff calc(var(--v,1)*360deg),rgba(12,16,20,.6) 0);box-shadow:0 3px 7px rgba(10,14,18,.4)}
.cw-sqpin .cw-i{width:17px;height:17px}
.cw-sqpin.foe{color:#fff;border-radius:9px;background:linear-gradient(var(--foe),var(--foe)) center/26px 26px no-repeat,conic-gradient(#fff calc(var(--v,1)*360deg),rgba(12,16,20,.6) 0)}
.cw-sqpin.on{box-shadow:0 0 0 4px rgba(255,255,255,.92),0 5px 12px rgba(10,14,18,.5)}
.cw-flag svg{display:block;width:40px;height:56px;margin:-52px 0 0 -8px;animation:cw-drop .26s cubic-bezier(.3,1.5,.5,1)}
@keyframes cw-drop{from{transform:translateY(-34px);opacity:0}}

/* along the top */
.cw-status{position:absolute;left:var(--l);right:calc(var(--r) + 116px);top:var(--t);display:flex;gap:8px;flex-wrap:wrap}
.cw-ui .cw-chip{display:flex;align-items:center;gap:7px;height:44px;padding:0 13px 0 10px;border-radius:14px;pointer-events:none;white-space:nowrap}
.cw-chip b{font-weight:750;font-size:18px}.cw-chip .cw-i{width:20px;height:20px;color:var(--team-lit)}
.cw-attack b{font-size:15px;font-weight:650}
.cw-ui button.cw-attack:disabled{opacity:1}.cw-ui .cw-attack.soon,.cw-ui .cw-attack.now{background:color-mix(in srgb,var(--foe) 72%,#12161b);color:#fff}.cw-attack.soon .cw-i,.cw-attack.now .cw-i{color:#fff}
.cw-toast{max-width:340px;padding:11px 16px;border-radius:14px;font-weight:600;pointer-events:none}.cw-says{flex-basis:100%}
/* the corner: pause, speed, map */
.cw-corner{position:absolute;right:var(--r);top:var(--t);width:104px;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cw-ui .cw-key{height:46px;border-radius:14px;display:grid;place-items:center;background:var(--panel);box-shadow:var(--lift);font-weight:750;font-size:17px}
.cw-key .cw-i{width:20px;height:20px}.cw-ui .cw-key.on{background:var(--team);color:var(--on-team)}
.cw-map{position:absolute;right:var(--r);top:calc(var(--t) + 54px);width:104px;height:104px;border-radius:16px;overflow:hidden;box-shadow:0 0 0 3px var(--panel),var(--lift);pointer-events:auto;touch-action:none;background:var(--panel)}
.cw-map canvas{display:block;width:100%;height:100%}
.cw-age{position:absolute;right:var(--r);top:calc(var(--t) + 168px);width:104px;padding:8px 10px 9px;border-radius:14px;background:var(--panel);box-shadow:var(--lift);display:grid;gap:5px;pointer-events:none}
.cw-age b{font-size:14px;line-height:1.15;font-weight:750}.cw-age span:not(.cw-bar){font-size:12px;line-height:1.2}.cw-age .cw-bar{height:5px}.cw-busy .cw-age{display:none}
/* trouble in town */
.cw-trouble{flex-basis:100%;max-width:330px;display:grid;grid-template-columns:1fr;gap:7px;padding:8px 8px 11px 12px;pointer-events:auto}
.cw-trouble .cw-row{align-items:center}.cw-ui .cw-trouble .cw-where{flex:1;min-width:0;min-height:46px;display:flex;gap:9px;align-items:center;text-align:left;white-space:normal}.cw-trouble p{font-size:14px;line-height:1.3}
.cw-trouble .cw-where .cw-i{color:var(--team-lit);width:26px;height:26px}.cw-trouble .cw-where b{font-size:17px}
.cw-ui .cw-trouble .cw-go{min-height:46px;font-size:15px;padding:0 12px;flex:none}.cw-trouble .cw-bar{height:5px}
/* pause and the end */
.cw-menu{position:absolute;inset:0;z-index:5;pointer-events:auto;display:grid;place-items:center;padding:var(--t) var(--r) var(--b) var(--l);background:rgba(12,16,20,.5)}
.cw-menu .cw-card{width:100%;max-width:380px;padding:22px 20px 20px;display:grid;gap:12px;text-align:center}
.cw-menu .cw-tally{display:flex;justify-content:center;gap:26px;padding:4px 0 6px}.cw-tally div{display:grid}.cw-tally b{font-size:26px;line-height:1.15;font-weight:800}
/* growing the town */
.cw-ui button.cw-chip{pointer-events:auto}.cw-ui button.cw-chip:not(.soon):not(.now){background:var(--panel)}.cw-chip span{font-size:14px;font-weight:600}
.cw-ui .cw-people.soon{background:#f4f6f3;color:#12161b}.cw-people.soon .cw-i{color:#12161b}
.cw-grow{position:absolute;left:var(--l);right:var(--r);bottom:var(--b);margin:0 auto;max-width:460px;padding:16px;display:grid;gap:12px}
.cw-grow header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:-4px -4px -6px 0}.cw-grow .cw-x{display:grid;place-items:center;background:none}
.cw-grow .cw-bar{height:10px;border-radius:5px}
.cw-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cw-ui .cw-pair button{min-height:92px;padding:12px 14px;display:grid;align-content:center;gap:2px;text-align:left;border-radius:16px;background:rgba(255,255,255,.12)}
.cw-pair b{font-size:18px}.cw-pair span{font-size:14px;line-height:1.3}
.cw-slide{width:100%;height:44px;margin:0;background:none;-webkit-appearance:none;appearance:none;pointer-events:auto;touch-action:none}
.cw-slide::-webkit-slider-runnable-track{height:10px;border-radius:5px;background:rgba(255,255,255,.18)}.cw-slide::-moz-range-track{height:10px;border-radius:5px;background:rgba(255,255,255,.18)}
.cw-slide::-webkit-slider-thumb{-webkit-appearance:none;width:34px;height:34px;margin-top:-12px;border-radius:50%;border:3px solid #fff;background:var(--team);box-shadow:0 3px 8px rgba(0,0,0,.4)}
.cw-slide::-moz-range-thumb{width:30px;height:30px;border-radius:50%;border:3px solid #fff;background:var(--team)}
.cw-ring{position:absolute;inset:0;width:100%;height:100%}.cw-ring path{fill:color-mix(in srgb,var(--team) 16%,transparent);stroke:#fff;stroke-width:3;stroke-dasharray:10 7;stroke-linejoin:round}.cw-ring.bad path{stroke:var(--foe-lit)}
.cw-busy .cw-squads,.cw-busy .cw-build,.cw-moving .cw-status>:not(.cw-attack):not(.cw-xp){display:none!important}
.cw-moving .cw-top{background:var(--panel);border-radius:14px;padding:9px 14px;text-shadow:none;top:calc(var(--t) + 54px);right:calc(var(--r) + 116px);text-align:left}.cw-moving .cw-top h1{font-size:22px}.cw-moving .cw-top p{font-size:14px}
.cw-ring.cw-inside path{stroke-width:2;stroke-dasharray:6 7;fill:color-mix(in srgb,var(--team) 12%,transparent)}
/* build */
.cw-ui .cw-build{position:absolute;right:var(--r);bottom:calc(var(--b) + 104px);display:flex;align-items:center;gap:8px;padding:0 20px 0 16px}
.cw-squads:has(.cw-orders:not([hidden]))~.cw-build{display:none}
.cw-sheet{position:absolute;left:var(--l);right:var(--r);bottom:var(--b);margin:0 auto;max-width:520px;max-height:min(48%,470px);display:flex;flex-direction:column;padding:8px 8px 0;border-radius:22px;overflow:hidden}
.cw-tabs{display:flex;gap:4px;padding-bottom:8px}.cw-ui .cw-tabs button{flex:1;min-height:46px;border-radius:14px;font-weight:650;color:rgba(244,246,243,.74)}
.cw-ui .cw-tabs button.on{background:rgba(255,255,255,.14);color:#fff}.cw-ui .cw-tabs .cw-x{flex:none;display:grid;place-items:center}
.cw-list{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding-bottom:22px;scrollbar-width:none;-webkit-mask-image:linear-gradient(#000 calc(100% - 26px),transparent);mask-image:linear-gradient(#000 calc(100% - 26px),transparent)}
.cw-ui .cw-item{width:100%;display:flex;align-items:center;gap:12px;min-height:66px;padding:8px 6px;text-align:left;border-radius:14px}
.cw-item+.cw-item{margin-top:2px}.cw-item:active:not(.no){background:rgba(255,255,255,.1)}
.cw-badge{flex:none;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;color:var(--on-team);background:linear-gradient(180deg,var(--team-lit),var(--team) 40%);box-shadow:0 -2px 0 var(--team-deep) inset}
.cw-text{flex:1;min-width:0;display:grid}.cw-text b{font-size:17px;line-height:1.25;font-weight:700}.cw-text span{font-size:14px;line-height:1.3}
.cw-cost{flex:none;width:80px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0 5px;padding:8px 10px;border-radius:12px;font-weight:750;font-size:17px;background:var(--team);color:var(--on-team)}
.cw-item.no .cw-badge{background:rgba(255,255,255,.13);color:rgba(255,255,255,.72);box-shadow:none}.cw-item.no .cw-cost{background:none;box-shadow:0 0 0 1.5px rgba(255,255,255,.28) inset;color:rgba(255,255,255,.8)}.cw-cost .cw-i{width:15px;height:15px}.cw-cost b{font-weight:750}.cw-cost span{flex-basis:100%;text-align:center;font-size:12px;font-weight:600}.cw-item.no b{color:rgba(255,255,255,.86)}
.cw-army{padding:2px 10px 8px;font-size:14px;font-weight:600}
.cw-empty{padding:18px 10px 26px}
.cw-placing{position:absolute;left:0;right:0;bottom:calc(var(--b) + 104px)}.cw-ui .cw-placing .cw-go{min-height:48px}
.cw-ghost{width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;display:grid;place-items:center;color:var(--on-team);background:var(--team);box-shadow:0 0 0 4px rgba(255,255,255,.92),0 6px 16px rgba(10,14,18,.45)}
.cw-ghost .cw-i{width:28px;height:28px}.cw-ghost.bad{background:#3a3f45;color:#fff;box-shadow:0 0 0 4px var(--foe-lit)}
.cw-work{width:30px;height:30px;margin:-30px 0 0 -15px;border-radius:50%;display:grid;place-items:center;color:#fff;background:radial-gradient(circle closest-side,var(--panel) 72%,transparent 74%),conic-gradient(var(--team-lit) calc(var(--v,0)*360deg),rgba(255,255,255,.35) 0)}
.cw-ui .cw-work{pointer-events:auto;background:radial-gradient(circle closest-side,var(--panel) 72%,transparent 74%),conic-gradient(var(--team-lit) calc(var(--v,0)*360deg),rgba(255,255,255,.35) 0)}.cw-work::after{content:"";position:absolute;inset:-8px;border-radius:50%}
.cw-work .cw-i{width:15px;height:15px}

@media (orientation:landscape) and (max-height:520px){
 .cw-choose{display:grid;grid-template-columns:1fr 1.1fr;grid-template-rows:auto auto auto 1fr;column-gap:24px;align-items:center;justify-items:center}
 .cw-choose .cw-stage{grid-column:1;grid-row:1/5;height:100%;order:0}.cw-choose h1{align-self:end;margin-bottom:12px}
 .cw-choose>:not(.cw-stage){grid-column:2}
 .cw-site{left:auto;margin:0;width:330px;gap:9px;padding:12px 14px}
 .cw-moving .cw-site{gap:5px;padding:9px 14px 10px}.cw-moving .cw-site p{line-height:1.25;font-size:14px}.cw-moving .cw-facts{gap:3px}.cw-ui.cw-moving .cw-top{right:calc(var(--r) + 342px)}
 .cw-fact{grid-template-columns:62px 1fr auto 40px;font-size:14px}.cw-ui .cw-row .cw-go,.cw-ui .cw-row .cw-soft{padding:0 12px;font-size:16px}
 .cw-top{right:calc(var(--r) + 340px)}
 .cw-grow{left:auto;margin:0;width:360px}
 .cw-squads .cw-orders{max-width:440px;padding:5px 5px 5px 14px;font-size:15px}
 .cw-sheet{left:auto;margin:0;width:400px;max-height:calc(100% - var(--t) - var(--b) - 56px)}
 .cw-ui .cw-build{bottom:calc(var(--b) + 4px)}.cw-placing{bottom:calc(var(--b) + 104px);left:auto;right:0;width:470px}.cw-strip{max-width:calc(100% - 150px)}
}
@media (max-height:700px) and (orientation:portrait){.cw-ui h1{font-size:25px}.cw-ui .cw-pick{height:62px}}
@media (prefers-reduced-motion:reduce){.cw-ui *{transition:none!important;animation:none!important}}
`;
