export const MOBILE_VIEW =
  '(max-width: 600px), (max-width: 980px) and (max-height: 520px) and (orientation: landscape)';

export function initMobileView() {
  const media = window.matchMedia(MOBILE_VIEW);
  const toggle = document.getElementById('panelToggle');
  const panel = document.getElementById('detailPanel');
  // The adjacent kata panels stay anchored to the top scene commands. Other
  // mobile menus move beside the bottom controls as before.
  const trays = [...document.querySelectorAll('.tool-tray:not(#kataTray):not(#kataSubmenu)')].map(
    (tray) => {
      const marker = document.createComment('menu position');
      tray.before(marker);
      return { tray, marker };
    },
  );
  const bar = document.createElement('div');
  bar.className = 'mobile-explanation-bar';
  bar.hidden = true;
  toggle.before(bar);
  const pairs = [...document.querySelectorAll('.playback-dock > .dock-pair')];
  const tour = document.getElementById('tourHelp');
  const stage = document.getElementById('stage');
  const moved = [pairs[0], toggle, pairs[1], tour].map((element) => {
    const marker = document.createComment('control position');
    element.before(marker);
    return { element, marker };
  });
  function apply() {
    const closed = media.matches;
    toggle.setAttribute('aria-expanded', String(!closed));
    toggle.setAttribute('aria-label', closed ? 'Mostrar explicação' : 'Recolher explicação');
    panel.inert = closed;
    bar.hidden = !media.matches;
    if (media.matches) {
      bar.append(pairs[0], toggle, pairs[1]);
      stage.append(tour);
    } else {
      for (const { element, marker } of moved) marker.after(element);
    }
    for (const { tray, marker } of trays) {
      tray.classList.toggle('mobile-tray', media.matches);
      if (media.matches) document.body.append(tray);
      else marker.after(tray);
    }
  }
  apply();
  media.addEventListener('change', apply);
}
