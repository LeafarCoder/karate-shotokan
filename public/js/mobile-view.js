const MOBILE_VIEW =
  '(max-width: 600px), (max-width: 980px) and (max-height: 520px) and (orientation: landscape)';

export function initMobileView() {
  const media = window.matchMedia(MOBILE_VIEW);
  const toggle = document.getElementById('panelToggle');
  const panel = document.getElementById('detailPanel');
  const trays = [...document.querySelectorAll('.tool-tray')].map((tray) => {
    const marker = document.createComment('menu position');
    tray.before(marker);
    return { tray, marker };
  });
  function apply() {
    const closed = media.matches;
    toggle.setAttribute('aria-expanded', String(!closed));
    toggle.setAttribute('aria-label', closed ? 'Mostrar explicação' : 'Recolher explicação');
    panel.inert = closed;
    for (const { tray, marker } of trays) {
      tray.classList.toggle('mobile-tray', media.matches);
      if (media.matches) document.body.append(tray);
      else marker.after(tray);
    }
  }
  apply();
  media.addEventListener('change', apply);
}
