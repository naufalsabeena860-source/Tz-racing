/* TZ Racing :: main.js — entry point, Android back-button + lifecycle hooks */
'use strict';

window.addEventListener('error', e => { const el = document.getElementById('err'); if (el && !G.loaded) { el.style.display = 'block'; el.textContent = 'Error: ' + e.message + '\n' + (e.filename || '').split('/').pop() + ':' + e.lineno; } });
window.addEventListener('load', () => { boot(); });

/* called by the Android shell when the hardware Back button is pressed; return true when handled */
window.TZBack = function () {
  const s = G.scene;
  if (Keyboard.active) { Keyboard.done(false); return true; }
  if (G.chatOpen) { G.chatOpen = false; return true; }
  if (s === 'play') { goScene('pause'); return true; }
  if (s === 'players') { G.scene = G.playersFrom || 'play'; G.sceneT = 0; return true; }
  if (s === 'pause') { G.scene = 'play'; G.sceneT = 0; return true; }
  if (s === 'map') { G.scene = G.mapReturn || 'play'; return true; }
  if (s === 'results') { if (G.results && G.results.online) { Net.backToSession(); return true; } G.results = null; startFree(); return true; }
  if (['dealer', 'garage', 'setup', 'settings', 'records', 'events', 'online'].includes(s)) { Input.pressed.Escape = true; return true; }
  return false;
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (G.scene === 'play') goScene('pause'); savePos(); Safe.clean(); if (A.ctx) A.ctx.suspend(); } else { Safe.resumed(); if (A.ctx) A.ctx.resume(); }
});
/* Android can drop the GL context when the app is in the background: save and restart cleanly */
{ const glc = document.getElementById('gl');
  glc.addEventListener('webglcontextlost', e => { e.preventDefault(); try { savePos(); Save.persist(); } catch (err) {} });
  glc.addEventListener('webglcontextrestored', () => location.reload()); }
window.addEventListener('pagehide', () => { try { savePos(); Safe.clean(); } catch (e) {} });
/* last-resort net: an uncaught error while playing is counted, never fatal */
window.addEventListener('error', e => { if (G.loaded) Safe.report('window', e.error || e.message); });
window.addEventListener('unhandledrejection', e => { if (G.loaded) Safe.report('promise', e.reason); });
window.TZ = { G, Save, Input, UI, Safe, Events, EVENTS, Net };
