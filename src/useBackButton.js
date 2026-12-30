import { useEffect, useRef } from "react";

// Systémové tlačidlo "späť" na mobile urobí to isté ako ⬅ Späť na stránke.
// Každá otvorená obrazovka je jedna vrstva a má jeden záznam v histórii
// prehliadača. Na hlavnej stránke vrstva nie je, preto "späť" stránku opustí.
const layers = [];
let waiting = false; // čaká sa, kým prehliadač dokončí návrat v histórii
let planned = false;
let waitTimer = null;

function getDepth() {
  return window.history.state?.depth || 0;
}

// Zrovná počet záznamov v histórii s počtom otvorených obrazoviek
function syncHistory() {
  planned = false;
  if (waiting) return;

  for (let depth = getDepth(); depth < layers.length; depth += 1) {
    window.history.pushState({ depth: depth + 1 }, "");
  }

  const extra = getDepth() - layers.length;
  if (extra > 0) {
    waiting = true;
    waitTimer = setTimeout(stopWaiting, 1000);
    window.history.go(-extra);
  }
}

function planSync() {
  if (planned) return;
  planned = true;
  setTimeout(syncHistory, 0);
}

function stopWaiting() {
  clearTimeout(waitTimer);
  waiting = false;
  planSync();
}

function handlePopState() {
  if (waiting) {
    stopWaiting();
    return;
  }

  const layer = layers[getDepth()];
  if (layer) layer.current();
  planSync();
}

window.addEventListener("popstate", handlePopState);

// open = obrazovka je otvorená, onBack = čo urobí jej tlačidlo ⬅ Späť
export function useBackButton(open, onBack) {
  const onBackRef = useRef(onBack);

  useEffect(() => {
    onBackRef.current = onBack;
  });

  useEffect(() => {
    // po obnovení stránky môžu v histórii ostať staré záznamy
    planSync();
    if (!open) return;

    layers.push(onBackRef);
    return () => {
      layers.splice(layers.indexOf(onBackRef), 1);
      planSync();
    };
  }, [open]);
}
