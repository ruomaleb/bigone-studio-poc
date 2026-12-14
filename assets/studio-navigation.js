/* Navigation commune au catalogue et aux dossiers. Les destinations sont fournies
   par chaque écran en fonction de l'opération et des droits de la session. */
const StudioNavigation = (() => {
  const shapes = {
    pilotage: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    preparation: '<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="3" fill="white"/><circle cx="16" cy="17" r="3" fill="white"/>',
    produits: '<path d="M3 4h9l9 9-8 8-10-10Z"/><circle cx="8" cy="9" r="1.4"/>',
    production: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
    menu: '<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M9 4v16"/>',
    settings: '<path d="m10 3-.6 2.1-2 .9-2-.6-2 3.4 1.6 1.5v2.4L3.4 14l2 3.5 2-.5 2 .9.6 2.1h4l.6-2.1 2-.9 2 .5 2-3.5-1.6-1.3v-2.4l1.6-1.5-2-3.4-2 .6-2-.9L14 3z"/><circle cx="12" cy="11.5" r="3"/>'
  };
  const icon = key => '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[key]+'</svg>';
  const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const labels = {pilotage:'Pilotage',preparation:'Préparation',produits:'Produits',production:'Production'};
  const spaces = urls => Object.entries(labels).filter(([key])=>urls[key]).map(([key,label])=>({key,label,href:urls[key]}));
  const rail = () => document.getElementById('studio-rail');
  function settings({network, mechanics, active}={}) {
    const menu=document.getElementById('operation-settings');
    menu.hidden=!network&&!mechanics;
    if(menu.hidden){menu.open=false;return;}
    if(!menu.firstElementChild)menu.innerHTML='<summary aria-label="Administration" title="Administration">'+icon('settings')+'</summary><div></div>';
    const panel=menu.lastElementChild;
    const entries=[['network',network,'Administration du réseau'],['mechanics',mechanics,'Administration de la mécanique']];
    const markup=entries.filter(([,href])=>href).map(([kind,href,label])=>'<a href="'+escape(href)+'"'+
      (kind===active?' aria-current="page"':'')+'>'+label+'</a>').join('');
    if(panel.innerHTML!==markup){menu.open=false;panel.innerHTML=markup;}
  }
  function expand(open) {
    rail().classList.toggle('expanded',open);
    const toggle=rail().querySelector('[data-rail-toggle]');
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Réduire le menu':'Déployer le menu');
  }
  function operationMenu({title, choices, directory}) {
    const picker = document.createElement('details');
    picker.className = 'rail-operation';
    picker.innerHTML = '<summary title="'+escape(title)+'" aria-label="Changer d’opération : '+escape(title)+'"><span>'+escape(title)+'</span><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></summary><div class="rail-operation-options"><div data-operation-choices></div><a class="rail-operation-directory" href="'+escape(directory)+'">Toutes les opérations</a></div>';
    const list = picker.querySelector('[data-operation-choices]');
    function show(entries, fallback) {
      list.innerHTML = entries.length
        ? entries.map(({label,href})=>'<a href="'+escape(href)+'">'+escape(label)+'</a>').join('')
        : '<p role="status">'+fallback+'</p>';
    }
    if (Array.isArray(choices)) {
      show(choices,'Aucune autre opération.');
    } else {
      let loading = false, loaded = false;
      picker.addEventListener('toggle',async () => {
        if (!picker.open || loading || loaded) return;
        loading = true;
        show([],'Chargement des opérations…');
        try {
          show(await choices(),'Aucune autre opération.');
          loaded = true;
        } catch {
          show([],'Liste indisponible.');
        } finally {
          loading = false;
        }
      });
    }
    return picker;
  }
  function draw(items,active,operation) {
    const side=rail(),expanded=side.classList.contains('expanded');
    const rows=items.map(({key,label,href,group})=>{
      const link='<a data-space href="'+escape(href)+'" title="'+escape(label)+'" aria-label="'+escape(label)+'"'+(key===active?' aria-current="page"':'')+'>'+icon(key)+'<span>'+escape(label)+'</span></a>';
      if(!group)return link;
      const toggle='<button class="rail-group" type="button" data-group="'+group.index+'" aria-label="Rubriques de '+escape(label)+'" aria-controls="group-'+group.index+'" aria-expanded="'+group.open+'"><span aria-hidden="true">'+(group.open?'⌄':'›')+'</span></button>';
      const children=group.items.map(([page,name])=>'<a href="#'+escape(page)+'" class="navpage"'+(page===group.current?' aria-current="page"':'')+'>'+escape(name)+'</a>').join('');
      return '<div class="rail-space">'+link+toggle+'</div><div class="rail-children" role="group" aria-label="'+escape(label)+'" id="group-'+group.index+'"'+(group.open?'':' hidden')+'>'+children+'</div>';
    }).join('');
    side.innerHTML='<button class="rail-toggle" data-rail-toggle type="button" aria-controls="rail-links">'+icon('menu')+'<span>Menu Studio</span></button>'+
      '<nav id="rail-links" aria-label="Navigation principale">'+rows+'</nav><div class="rail-context"></div>';
    if(operation)side.querySelector('#rail-links').before(operationMenu(operation));
    expand(expanded);
  }
  function addSearch(page,spec) {
    const [selector,label,links]=spec;
    const entries=[...page.querySelectorAll(selector)];
    const anchor=entries[0]?.closest('table,.list,.kit-gallery,.kit-response fieldset,.inset,.sheet') || entries[0];
    if(!anchor)return;
    const box=document.createElement('div');
    box.className='studio-local-filter';
    box.innerHTML='<label>'+escape(label)+'<input type="search" data-local-search></label><span role="status"></span>';
    (anchor.closest('.listwrap,.scroll,.pim-list')||anchor).before(box);
    const input=box.querySelector('input'),status=box.querySelector('[role=status]');
    const normalize=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
    const indexed=entries.map(node=>[node,normalize(node.textContent)]);
    const apply=()=>{
      const term=normalize(input.value.trim());
      let count=0;
      for(const [node,source] of indexed){node.hidden=!source.includes(term);if(!node.hidden)count++;}
      status.textContent=term?(count?count+(count>1?' résultats':' résultat'):'Aucun résultat'):'';
    };
    const q=new URLSearchParams(location.hash.split('?')[1]);
    input.value=q.get('recherche')||'';
    apply();
    input.addEventListener('input',()=>{
      apply();
      const update=hash=>{
        const [target,query]=hash.split('?'),params=new URLSearchParams(query);
        if(input.value)params.set('recherche',input.value);else params.delete('recherche');
        return target+(params.size?'?'+params:'');
      };
      history.replaceState(null,'',update(location.hash));
      if(links)for(const link of page.querySelectorAll(links))link.hash=update(link.hash);
    });
  }
  function focusMode(on) {
    document.body.classList.toggle('studio-focus',on);
    document.querySelectorAll('[data-studio-focus]').forEach(b=>{
      b.setAttribute('aria-pressed',String(on));
      b.textContent=on?'Quitter le plein écran':'Plein écran';
    });
  }
  function focusButton() {
    const on=document.body.classList.contains('studio-focus');
    return '<button type="button" class="ed-btn" data-studio-focus aria-pressed="'+on+'">'+(on?'Quitter le plein écran':'Plein écran')+'</button>';
  }
  document.addEventListener('click',e=>{
    const menu=document.getElementById('operation-settings');
    if(menu?.open&&(!menu.contains(e.target)||e.target.closest('a')))menu.open=false;
    const picker=rail()?.querySelector('.rail-operation[open]');
    if(picker&&!picker.contains(e.target))picker.open=false;
    const button=e.target.closest('[data-studio-focus]');
    if(button){focusMode(!document.body.classList.contains('studio-focus'));button.focus();return;}
    if(e.target.closest('[data-rail-toggle]'))return expand(!rail().classList.contains('expanded'));
    if(rail()?.classList.contains('expanded')&&(!rail().contains(e.target)||e.target.closest('a,[data-jump]')))expand(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
    const menu=document.getElementById('operation-settings');
    if(menu?.open){menu.open=false;menu.querySelector('summary').focus();return;}
    const picker=rail()?.querySelector('.rail-operation[open]');
    if(picker){picker.open=false;picker.querySelector('summary').focus();return;}
    if(rail()?.classList.contains('expanded')){expand(false);rail().querySelector('[data-rail-toggle]').focus();}
    else if(document.body.classList.contains('studio-focus')){focusMode(false);document.querySelector('[data-studio-focus]')?.focus();}
  });
  return {spaces,draw,settings,addSearch,focusMode,focusButton};
})();
