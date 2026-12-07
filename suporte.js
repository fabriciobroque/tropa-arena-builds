(() => {
  'use strict';
  const input = document.getElementById('pix-key');
  const button = document.getElementById('copy-pix');
  const status = document.getElementById('copy-status');
  button.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = 'Chave copiada! Agora abra o aplicativo do seu banco.';
    } catch {
      input.focus();
      input.select();
      status.textContent = 'Selecione e copie a chave acima para usar no aplicativo do seu banco.';
    } finally { button.disabled = false; }
  });
})();
