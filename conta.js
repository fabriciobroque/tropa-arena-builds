(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const api = new URL(window.TROPA_ACCOUNT_CONFIG.apiBase);
  if (api.protocol !== 'https:' && !(['localhost', '127.0.0.1'].includes(api.hostname) && api.protocol === 'http:')) throw new Error('Endpoint inválido');
  const storageKey = `tropa.account.session:${api.origin}`;
  const requests = new Set();
  let token = '', epoch = 0, profile = null, loading = false;
  try { token = sessionStorage.getItem(storageKey) || ''; } catch { /* Navegação sem armazenamento: sessão em memória. */ }
  const number = value => new Intl.NumberFormat('pt-BR').format(Number(value) || 0);
  function el(tag, text, className) { const node = document.createElement(tag); if (text != null) node.textContent = text; if (className) node.className = className; return node; }
  function notice(text = '', error = false) { $('notice').textContent = text; $('notice').className = `notice${error ? ' error' : ''}`; $('notice').hidden = !text; }
  function setToken(value) { token = value; try { if (value) sessionStorage.setItem(storageKey, value); else sessionStorage.removeItem(storageKey); } catch { /* A sessão continua nesta página. */ } }
  function clearSession() {
    epoch++; requests.forEach(controller => controller.abort()); requests.clear(); setToken(''); profile = null;
    $('profile-dialog').close(); $('history').replaceChildren(); $('collection').replaceChildren();
    $('dashboard-title').textContent = 'Sua jornada na arena'; $('profile-email').value = ''; $('profile-name').value = '';
    ['level', 'coins', 'matches', 'xp-label'].forEach(id => $(id).textContent = '—');
    $('dashboard').hidden = true;
  }
  async function request(path, { body, auth = true } = {}) {
    const controller = new AbortController(), version = epoch;
    requests.add(controller);
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const headers = { Accept: 'application/json' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (auth && token) headers.Authorization = `Bearer ${token}`;
      const response = await fetch(`${api.origin}${path}`, { method: body === undefined ? 'GET' : 'POST', headers,
        body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error' });
      if (version !== epoch) throw new DOMException('Sessão alterada', 'AbortError');
      let data;
      try { data = await response.json(); } catch { throw new Error('O servidor não retornou uma resposta válida. Tente novamente.'); }
      if (!response.ok) {
        const error = new Error(data.error || 'Não foi possível concluir. Tente novamente.'); error.status = response.status;
        if (response.status === 401 && auth) { clearSession(); showAuth('entrar'); notice('Sua sessão expirou. Entre novamente.', true); }
        throw error;
      }
      return data;
    } catch (error) {
      if (version !== epoch) { error.stale = true; throw error; }
      if (error.name === 'AbortError') throw new Error('O servidor demorou para responder. Tente novamente.');
      if (error instanceof TypeError) throw new Error('Não foi possível conectar. Verifique sua conexão e tente novamente.');
      throw error;
    } finally { clearTimeout(timeout); requests.delete(controller); }
  }
  function mode(value, focus = false) {
    const register = value === 'cadastro';
    $('login-form').hidden = register; $('register-form').hidden = !register;
    $('login-mode').setAttribute('aria-pressed', String(!register)); $('register-mode').setAttribute('aria-pressed', String(register));
    history.replaceState(null, '', register ? '#cadastro' : '#entrar');
    if (focus) $(register ? 'register-name' : 'login-email').focus();
  }
  function showAuth(value = 'entrar') { $('loading').hidden = true; $('dashboard').hidden = true; $('auth').hidden = false; mode(value); document.title = 'Minha conta — Tropa Arena'; }
  function busy(form, value, label) { const button = form.querySelector('[type=submit]'); button.disabled = value; button.textContent = value ? 'Aguarde…' : label; form.setAttribute('aria-busy', String(value)); }
  function renderProfile(data) {
    profile = data;
    $('dashboard-title').textContent = `Olá, ${data.name}.`;
    $('profile-badge').textContent = `JOGADOR #${data.id}`;
    $('profile-avatar').src = `img/account/avatar_${Math.max(0, Math.min(7, Number(data.avatar) || 0)) + 1}.png`;
    $('level').textContent = number(data.level); $('coins').textContent = number(data.coins); $('matches').textContent = number(data.matches);
    $('xp-label').textContent = `${number(data.xpIntoLevel)} / ${number(data.xpForNext)} XP`;
    $('xp-progress').max = Math.max(1, data.xpForNext); $('xp-progress').value = Math.max(0, data.xpIntoLevel);
    $('xp-hint').textContent = `${number(Math.max(0, data.xpForNext - data.xpIntoLevel))} XP para o nível ${number(data.level + 1)}`;
    document.title = 'Meu painel — Tropa Arena';
  }
  function empty(parent, title, text, link = false) {
    const box = el('div', null, 'empty-state'); box.append(el('strong', title), el('p', text));
    if (link) { const a = el('a', 'Baixar o jogo', 'button'); a.href = 'index.html#baixar'; box.append(a); }
    parent.replaceChildren(box);
  }
  function renderHistory(data) {
    const target = $('history'), matches = Array.isArray(data.matches) ? data.matches : [];
    $('history-count').textContent = `${matches.length} RECENTES`;
    if (!matches.length) { empty(target, 'Sua primeira história ainda vai começar.', 'Jogue uma partida online com esta conta. Seu resultado aparecerá aqui ao terminar.', true); return; }
    target.replaceChildren();
    matches.forEach(match => {
      const row = el('article', null, 'match-row'), heading = el('div', null, 'match-heading');
      const title = el('div', null, 'match-title'), date = new Date(match.playedAt), time = el('time');
      if (!Number.isNaN(date.getTime())) { time.dateTime = date.toISOString(); time.textContent = date.toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }); }
      else time.textContent = 'Data indisponível';
      title.append(el('strong', `${number(match.rounds)} rounds · ${number(match.players)} jogadores`), time);
      heading.append(el('span', `${number(match.placement)}º`, `placement${match.placement <= 4 ? ' top' : ''}`), title, el('span', `+${number(match.xp)} XP`, 'match-xp'));
      row.append(heading);
      const roster = el('div', null, 'match-roster'); roster.setAttribute('aria-label', 'Tropa utilizada');
      (match.units || []).forEach(entry => {
        const [id, rawStar] = String(entry).split('*');
        const unit = Object.prototype.hasOwnProperty.call(window.TROPA_ACCOUNT_UNITS, id) ? window.TROPA_ACCOUNT_UNITS[id] : null;
        const stars = Math.max(1, Math.min(3, Number(rawStar) || 1)), cell = el('div', null, 'match-unit');
        if (unit) { const image = el('img'); image.src = `img/comps/units/${id}.webp`; image.alt = `${unit}, ${stars} estrelas`; image.title = image.alt; image.loading = 'lazy'; cell.append(image); }
        else { cell.append(el('span', '?')); cell.title = 'Unidade do histórico'; }
        cell.append(el('small', '★'.repeat(stars))); roster.append(cell);
      });
      row.append(roster); target.append(row);
    });
  }
  function renderCollection(data) {
    const target = $('collection'), owned = (data.items || []).filter(item => item.owned).sort((a, b) => Number(b.equipped) - Number(a.equipped));
    target.replaceChildren();
    if (!owned.length) { empty(target, 'Nenhum cosmético encontrado.', 'Sua coleção aparecerá aqui assim que estiver disponível.'); return; }
    owned.forEach(item => {
      const row = el('div', null, 'cosmetic'), mark = el('span', item.kind === 'arena' ? '◇' : '✦', 'cosmetic-mark'); mark.setAttribute('aria-hidden', 'true');
      const text = el('div'); text.append(el('strong', item.name), el('small', item.kind === 'arena' ? 'Arena' : 'Mascote')); row.append(mark, text);
      if (item.equipped) row.append(el('span', 'EM USO', 'tag'));
      target.append(row);
    });
  }
  async function loadDashboard() {
    if (!token || loading) return;
    loading = true; const version = epoch;
    notice(); $('refresh').disabled = true;
    if (!profile) { $('auth').hidden = true; $('dashboard').hidden = true; $('loading').hidden = false; $('loading').querySelector('.loader').hidden = false;
      $('loading').querySelector('h1').textContent = 'Preparando seu painel'; $('loading').querySelector('p').textContent = 'Buscando os dados da sua conta.'; $('retry-session').hidden = true; $('leave-session').hidden = true; }
    try {
      const data = await request('/api/profile'); if (version !== epoch) return;
      renderProfile(data); $('auth').hidden = true; $('loading').hidden = true; $('dashboard').hidden = false; history.replaceState(null, '', '#painel');
      $('history').textContent = 'Carregando suas partidas…'; $('collection').textContent = 'Carregando sua coleção…';
      const results = await Promise.allSettled([request('/api/history'), request('/api/shop')]);
      if (version !== epoch) return;
      if (results[0].status === 'fulfilled') renderHistory(results[0].value); else empty($('history'), 'Não foi possível carregar as partidas.', 'Use “Atualizar dados” para tentar novamente.');
      if (results[1].status === 'fulfilled') renderCollection(results[1].value); else empty($('collection'), 'Coleção indisponível no momento.', 'Use “Atualizar dados” para tentar novamente.');
      $('updated').textContent = results.some(r => r.status === 'rejected') ? 'Alguns dados não carregaram. Tente atualizar novamente.' : `Atualizado às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`;
    } catch (error) {
      if (error.stale || version !== epoch) return;
      notice(error.message, true);
      if (!profile) { $('loading').querySelector('.loader').hidden = true; $('loading').querySelector('h1').textContent = 'Vamos tentar de novo?'; $('loading').querySelector('p').textContent = 'Seus dados continuam salvos. Tente conectar novamente.'; $('retry-session').hidden = false; $('leave-session').hidden = false; }
    } finally { loading = false; $('refresh').disabled = false; }
  }
  for (const kind of ['login', 'register']) {
    const form = $(`${kind}-form`), register = kind === 'register';
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (form.querySelector('[type=submit]').disabled) return;
      if (register && $('register-password').value !== $('register-confirm').value) { $('register-confirm').setCustomValidity('As senhas precisam ser iguais.'); $('register-confirm').reportValidity(); return; }
      notice(); busy(form, true); const body = { email: form.elements.email.value.trim(), password: form.elements.password.value };
      if (register) body.name = form.elements.name.value.trim();
      try { const session = await request(`/api/${kind}`, { body, auth: false });
        if (!session.token) throw new Error('Não foi possível iniciar a sessão. Tente novamente.');
        epoch++; setToken(session.token); form.reset(); profile = null; await loadDashboard();
        if (!$('dashboard').hidden) $('dashboard-title').focus();
      } catch (error) { if (!error.stale) notice(error.message, true); }
      finally { form.elements.password.value = ''; if (register) form.elements.confirm.value = ''; busy(form, false, register ? 'Criar minha conta' : 'Entrar no meu painel'); }
    });
  }
  ['register-password', 'register-confirm'].forEach(id => $(id).addEventListener('input', () => $('register-confirm').setCustomValidity('')));
  $('login-mode').onclick = () => { notice(); mode('entrar', true); };
  $('register-mode').onclick = $('register-shortcut').onclick = () => { notice(); mode('cadastro', true); };
  document.querySelectorAll('[data-password]').forEach(button => button.addEventListener('click', () => { const input = $(button.dataset.password), visible = input.type === 'password'; input.type = visible ? 'text' : 'password'; button.textContent = visible ? 'Ocultar' : 'Mostrar'; button.setAttribute('aria-pressed', String(visible)); button.setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha'); }));
  $('refresh').onclick = $('retry-session').onclick = loadDashboard;
  $('leave-session').onclick = () => { clearSession(); showAuth(); notice(); };
  $('logout').onclick = async () => {
    $('logout').disabled = true; let message = 'Você saiu da sua conta.';
    try { await request('/api/logout', { body: {} }); } catch (error) { if (!error.stale) message = 'Você saiu desta aba. Não foi possível confirmar a saída no servidor; a sessão remota ficará válida até expirar.'; }
    finally { clearSession(); showAuth(); notice(message); $('logout').disabled = false; $('login-email').focus(); }
  };
  for (let i = 0; i < 8; i++) { const label = el('label'), radio = el('input'), image = el('img'); radio.type = 'radio'; radio.name = 'avatar'; radio.value = String(i); radio.setAttribute('aria-label', `Avatar ${i + 1}`); image.src = `img/account/avatar_${i + 1}.png`; image.alt = ''; image.width = 72; image.height = 72; label.append(radio, image); $('avatar-options').append(label); }
  $('edit-profile').onclick = () => { if (!profile) return; $('profile-name').value = profile.name; $('profile-email').value = profile.email; $('profile-form').elements.avatar.value = String(profile.avatar); $('profile-error').hidden = true; $('profile-dialog').showModal(); };
  $('close-profile').onclick = () => $('profile-dialog').close();
  $('profile-form').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; if (form.querySelector('[type=submit]').disabled) return;
    busy(form, true); $('profile-error').hidden = true;
    try { renderProfile(await request('/api/profile', { body: { name: $('profile-name').value.trim(), avatar: Number(form.elements.avatar.value) } })); $('profile-dialog').close(); notice('Perfil atualizado. As mudanças também aparecem no jogo.'); }
    catch (error) { if (!error.stale) { $('profile-error').textContent = error.message; $('profile-error').hidden = false; } }
    finally { busy(form, false, 'Salvar perfil'); }
  });
  window.addEventListener('hashchange', () => { if (!token) mode(location.hash === '#cadastro' ? 'cadastro' : 'entrar'); });
  window.addEventListener('pageshow', event => { if (event.persisted) { let stored = ''; try { stored = sessionStorage.getItem(storageKey) || ''; } catch { stored = token; } if (stored !== token) { clearSession(); setToken(stored); } if (token) loadDashboard(); else showAuth(); } });
  if (token) loadDashboard(); else showAuth(location.hash === '#cadastro' ? 'cadastro' : 'entrar');
})();
