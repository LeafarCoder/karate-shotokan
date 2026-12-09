const button = document.getElementById('installApp');
const status = document.getElementById('installStatus');
const section = document.getElementById('installSection');
const standalone = window.matchMedia('(display-mode: standalone)');
let installPrompt;
function updateInstalled() {
  section.hidden = standalone.matches || navigator.standalone === true;
}
updateInstalled();
standalone.addEventListener('change', updateInstalled);
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', () => {
  installPrompt = undefined;
  section.hidden = true;
});
button.addEventListener('click', async () => {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = undefined;
    await prompt.prompt();
    await prompt.userChoice;
    return;
  }
  status.textContent =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      ? 'No Safari, toca em Partilhar e em Adicionar ao ecrã principal. Ativa Abrir como aplicação e confirma em Adicionar.'
      : 'No menu do navegador, escolhe Instalar aplicação ou Adicionar ao ecrã principal. A instalação precisa de uma ligação HTTPS.';
});
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {
    status.textContent =
      'Não foi possível preparar o acesso sem ligação. Tenta novamente quando tiveres internet.';
  });
}
