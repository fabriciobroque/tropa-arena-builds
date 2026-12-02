/* Guia estático: filtros, detalhes acessíveis e formações do laboratório. */
(() => {
  'use strict';
  const data = window.TROPA_COMPS;
  const $ = s => document.querySelector(s);
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fold = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const costColors = ['','#929aa7','#73ad78','#70a4d8','#ba89d6','#e1b551'];
  const art = (group, id) => `img/comps/${group}/${id}.webp`;
  const percent = value => value.toLocaleString('pt-BR', {minimumFractionDigits:1,maximumFractionDigits:1}) + '%';
  const state = {tier:'all',search:'',trait:'all',mixed:false};
  const openIds = new Set();
  const dialog = $('#unit-dialog');
  let previousFocus;

  if (!data) { $('#comp-list').textContent = 'Não foi possível carregar o guia. Recarregue a página.'; return; }
  Object.entries(data.traits).forEach(([id,t]) => {
    const option = document.createElement('option');option.value=id;option.textContent=t.name;$('#trait-filter').append(option);
  });
  function champion(id, equipment=[], button=false, compId='') {
    const u=data.units[id];
    const content=`<span class="portrait" style="--cost:${costColors[u.cost]}"><img src="${art('units',id)}" width="160" height="160" loading="lazy" alt=""></span><span class="champ-name">${escape(u.name)}</span>`;
    const items=equipment.length?`<span class="mini-items">${equipment.map(i=>`<img src="${art('items',i)}" width="16" height="16" loading="lazy" alt="${escape(data.items[i].name)}">`).join('')}</span>`:'';
    return button?`<button class="unit-button" type="button" data-unit="${id}" data-comp="${compId}" aria-label="Ver ${escape(u.name)}">${content}</button>`:`<span class="champ">${content}${items}</span>`;
  }
  function card(comp) {
    const details=document.createElement('details');details.className='comp-card';details.id=comp.id;
    details.innerHTML=`<summary><span class="tier-badge ${comp.tier.toLowerCase()}" aria-label="Tier ${comp.tier}">${comp.tier}</span><div><h3 class="comp-title">${escape(comp.name)}</h3><div class="comp-meta"><span class="tag">Nível 8</span><span class="tag">2 estrelas</span>${comp.mixed?'<span class="tag mixed">Origens equilibradas</span>':''}</div></div><div class="champion-row">${comp.units.map(id=>champion(id,comp.formation.find(p=>p.id===id).items)).join('')}</div><span class="chevron" aria-hidden="true"></span></summary><div class="details-body"></div>`;
    details.addEventListener('toggle',()=>{
      if(details.open){openIds.add(comp.id);if(!details.dataset.loaded){details.querySelector('.details-body').innerHTML=expanded(comp);details.dataset.loaded='true';}}
      else openIds.delete(comp.id);
    });
    if(openIds.has(comp.id)) details.open=true;
    return details;
  }
  function board(comp,wide=false) {
    const formation=wide?comp.wideFormation:comp.formation;
    let cells='';
    for(let row=0;row<4;row++)for(let col=0;col<7;col++){
      const x=42+col*64+(row%2)*32,y=42+row*70;
      const unit=formation.find(p=>p.col===col&&p.row===row);
      const hex=`${x},${y-34} ${x+29},${y-17} ${x+29},${y+17} ${x},${y+34} ${x-29},${y+17} ${x-29},${y-17}`;
      if(!unit){cells+=`<polygon class="hex-slot" points="${hex}" opacity=".65"/>`;continue;}
      const u=data.units[unit.id];
      const label=`${u.name}, linha ${row+1}, coluna ${col+1}${unit.items.length?', itens: '+unit.items.map(i=>data.items[i].name).join(', '):''}`;
      cells+=`<g class="hex-unit" role="button" tabindex="0" data-unit="${unit.id}" data-comp="${comp.id}" aria-label="${escape(label)}"><polygon class="hex-slot" points="${hex}" style="stroke:${costColors[u.cost]}"/><image href="${art('units',unit.id)}" x="${x-25}" y="${y-28}" width="50" height="50"/>${unit.items.map((i,k)=>`<image href="${art('items',i)}" x="${x-unit.items.length*7+k*14}" y="${y+16}" width="13" height="13"/>`).join('')}</g>`;
    }
    return `<svg class="hex-board" viewBox="0 0 500 298" role="group" aria-label="Formação ${wide?'aberta':'central'} de ${escape(comp.name)}. Toque em um campeão para ver os detalhes.">${cells}</svg>`;
  }
  function expanded(comp) {
    return `<div class="detail-top"><div><p class="section-label">Plano de jogo</p><p>${escape(comp.strategy)}</p></div><div><p class="section-label">Sinergias ativas</p><div class="trait-list">${comp.traits.map(t=>`<button type="button" class="trait-pill" data-trait-info="${t.id}" aria-label="${t.count} ${data.traits[t.id].name}, bônus de ${t.active}; ver efeito"><img src="${art('traits',t.id)}" width="22" height="22" loading="lazy" alt=""><strong>${t.active}</strong> ${escape(data.traits[t.id].name)}${t.count!==t.active?` <span>(${t.count})</span>`:''}</button>`).join('')}</div></div></div>
    <div class="detail-grid"><div class="board-panel"><div class="panel-heading"><h3>Posicionamento</h3><div class="formation-switch" aria-label="Escolher formação"><button type="button" data-formation="central" data-comp="${comp.id}" aria-pressed="true">Central</button><button type="button" data-formation="wide" data-comp="${comp.id}" aria-pressed="false">Aberta</button></div></div><p class="board-axis">Frente · lado do adversário</p><div class="board-content">${board(comp)}</div><p class="board-axis">Sua retaguarda</p><p class="board-hint">Toque em um campeão para ver habilidade e itens.</p></div>
    <div><p class="section-label">Itens por campeão</p><div class="item-assignments">${comp.formation.filter(p=>p.items.length).map(p=>`<div class="item-line"><button type="button" class="item-owner" data-unit="${p.id}" data-comp="${comp.id}" style="--cost:${costColors[data.units[p.id].cost]}" aria-label="Ver ${data.units[p.id].name}"><img src="${art('units',p.id)}" width="44" height="44" loading="lazy" alt=""></button><span class="item-name">${escape(data.units[p.id].name)}</span><div class="item-equipment">${p.items.map(i=>`<button type="button" class="item-button" data-item="${i}" aria-label="${escape(data.items[i].name)}: ${escape(data.items[i].description)}"><img src="${art('items',i)}" width="36" height="36" loading="lazy" alt=""></button>`).join('')}</div></div>`).join('')}</div><p class="detail-note">Distribuição usada nos testes. Itens de ataque, magia e defesa divididos por função; adapte ao que encontrar.</p></div></div>
    <div class="adaptation"><div><p class="section-label">Uma abertura possível · nível 4</p><div class="early-roster">${comp.opening.map(id=>champion(id,[],true,comp.id)).join('')}</div><p class="detail-note">Use estas unidades de custo 1–2 enquanto procura o time final. A abertura é uma sugestão, sem tier próprio.</p></div><div><p class="section-label">Opções de troca</p>${comp.swaps.map(s=>`<div class="swap">${champion(s.outgoing,[],true,comp.id)}<div class="swap-copy"><strong>Sem ${escape(data.units[s.outgoing].name)}? Use ${escape(data.units[s.incoming].name)} por enquanto.</strong><small>${s.changes.map(escape).join('<br>')}</small></div>${champion(s.incoming,[],true,comp.id)}</div>`).join('')}<p class="detail-note">Cada troca é independente e pode mudar o tier da formação.</p></div></div>
    <div class="comp-foot"><span><span class="score">${percent(comp.score)}</span> de pontuação em ${comp.games.toLocaleString('pt-BR')} confrontos.<br>Com itens: ${percent(comp.withItems)} · Sem itens: ${percent(comp.withoutItems)}</span><button type="button" class="copy-button" data-share="${comp.id}">Copiar link da tropa</button></div>`;
  }
  function render() {
    const search=fold(state.search.trim());
    const selected=data.comps.filter(c=>(state.tier==='all'||c.tier===state.tier)&&(!state.mixed||c.mixed)&&(state.trait==='all'||c.traits.some(t=>t.id===state.trait))&&(!search||fold(c.name+' '+c.units.map(id=>data.units[id].name).join(' ')).includes(search)));
    const fragment=document.createDocumentFragment();let tier='';
    for(const c of selected){if(tier!==c.tier){tier=c.tier;const h=document.createElement('h3');h.className='tier-heading';h.textContent=`TIER ${tier} · ${tier==='S'?'Destaques':tier==='A'?'Alternativas fortes':'Opções situacionais'}`;fragment.append(h);}fragment.append(card(c));}
    $('#comp-list').replaceChildren(fragment);$('#result-count').textContent=`${selected.length} ${selected.length===1?'composição':'composições'}`;$('#empty').hidden=selected.length!==0;
  }
  function reset() {state.tier='all';state.search='';state.trait='all';state.mixed=false;$('#search').value='';$('#trait-filter').value='all';$('#mixed-only').checked=false;document.querySelectorAll('[data-tier]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tier==='all')));render();}
  function showDialog(html) {previousFocus=document.activeElement;$('#unit-detail').innerHTML=html;dialog.showModal();}
  dialog.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{if(previousFocus?.isConnected)previousFocus.focus();});
  dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
  function handleInfo(target) {
    const unit=target.closest('[data-unit]'),item=target.closest('[data-item]'),trait=target.closest('[data-trait-info]');
    if(unit){const u=data.units[unit.dataset.unit];const comp=data.comps.find(c=>c.id===unit.dataset.comp);const equipment=comp?.formation.find(p=>p.id===u.id)?.items||[];
      showDialog(`<img class="dialog-portrait" src="${art('units',u.id)}" width="160" height="160" style="--cost:${costColors[u.cost]}" alt=""><h2 id="unit-title">${escape(u.name)}</h2><div class="dialog-tags">Custo ${u.cost} · ${data.traits[u.origin].name} · ${data.traits[u.role].name}</div><p>${escape(u.ability)}</p>${equipment.length?'<h3>Itens nesta composição</h3>'+equipment.map(i=>`<p><strong>${escape(data.items[i].name)}</strong><br>${escape(data.items[i].description)}</p>`).join(''):''}`);return true;}
    if(item){const i=data.items[item.dataset.item];showDialog(`<img class="dialog-icon" src="${art('items',i.id)}" width="72" height="72" alt=""><h2 id="unit-title">${escape(i.name)}</h2><p>${escape(i.description)}</p>`);return true;}
    if(trait){const t=data.traits[trait.dataset.traitInfo];showDialog(`<img class="dialog-icon" src="${art('traits',trait.dataset.traitInfo)}" width="64" height="64" alt=""><h2 id="unit-title">${escape(t.name)}</h2><p>${escape(t.description)}</p>`);return true;}
    return false;
  }
  $('#comp-list').addEventListener('click',async e=>{
    if(handleInfo(e.target))return;
    const formation=e.target.closest('[data-formation]');
    if(formation){const panel=formation.closest('.board-panel');panel.querySelectorAll('[data-formation]').forEach(b=>b.setAttribute('aria-pressed',String(b===formation)));panel.querySelector('.board-content').innerHTML=board(data.comps.find(c=>c.id===formation.dataset.comp),formation.dataset.formation==='wide');return;}
    const share=e.target.closest('[data-share]');
    if(share){const url=new URL(location.href);url.hash=share.dataset.share;
      try{await navigator.clipboard.writeText(url.href);share.textContent='Link copiado';setTimeout(()=>{share.textContent='Copiar link da tropa';},2200);}
      catch{showDialog(`<h2 id="unit-title">Link da composição</h2><p>Copie este endereço para abrir a tropa diretamente.</p><input class="link-copy" readonly aria-label="Link da composição" value="${escape(url.href)}">`);dialog.querySelector('input').select();}
    }
  });
  $('#comp-list').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('g[data-unit]')){e.preventDefault();handleInfo(e.target);}});
  document.querySelectorAll('[data-tier]').forEach(b=>b.addEventListener('click',()=>{state.tier=b.dataset.tier;document.querySelectorAll('[data-tier]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render();}));
  $('#search').addEventListener('input',e=>{state.search=e.target.value;render();});
  $('#trait-filter').addEventListener('change',e=>{state.trait=e.target.value;render();});
  $('#mixed-only').addEventListener('change',e=>{state.mixed=e.target.checked;render();});
  $('#clear-filters').addEventListener('click',reset);$('#reset-empty').addEventListener('click',reset);
  function openHash(){const id=location.hash.slice(1);if(!data.comps.some(c=>c.id===id))return;openIds.add(id);reset();requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:'start'}));}
  render();openHash();window.addEventListener('hashchange',openHash);
})();
