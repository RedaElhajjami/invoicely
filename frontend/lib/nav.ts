// Menu latéral replié ou ouvert : gardé dans localStorage, posé sur <html data-nav>.

export const NAV_KEY = "invoicely:nav";
const EVENT = "invoicely:nav";

export function isNavCollapsed(): boolean {
  return document.documentElement.dataset.nav === "collapsed";
}

export function setNavCollapsed(collapsed: boolean) {
  if (collapsed) document.documentElement.dataset.nav = "collapsed";
  else delete document.documentElement.dataset.nav;
  try {
    localStorage.setItem(NAV_KEY, collapsed ? "collapsed" : "open");
  } catch {
    // navigation privée : le choix ne sera pas gardé, ce n'est pas grave
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeNav(callback: () => void) {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}
