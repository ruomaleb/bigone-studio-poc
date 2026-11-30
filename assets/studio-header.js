/* Actions d’en-tête communes au pilotage et au dossier. */
const StudioHeader = (() => {
  const host = document.querySelector('.studio-header-actions');
  const header = host.closest('header');
  const shapes = {
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8m-9 11a3 3 0 0 0 6 0"/>',
    user:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="9" r="3"/><path d="M5.5 19a6.8 6.8 0 0 1 13 0"/>',
    spark:'<path d="M10 3c.3 4 2 5.7 6 6-4 .3-5.7 2-6 6-.3-4-2-5.7-6-6 4-.3 5.7-2 6-6Zm8 10c.2 2.8 1.2 3.8 4 4-2.8.2-3.8 1.2-4 4-.2-2.8-1.2-3.8-4-4 2.8-.2 3.8-1.2 4-4Z"/>',
    arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
    network:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8m-8 6h8m-4-6v6"/>',
    chevron:'<path d="m6 9 6 6 6-6"/>',
    search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
    check:'<path d="m5 12 4 4L19 6"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[name]+'</svg>';
  const esc = value => String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const assistant = host.querySelector('.header-assistant');
  assistant.innerHTML = icon('spark')+'<span>Assistant</span>';
  header.querySelector('.global-nav,#bar').insertAdjacentHTML('beforebegin',
    '<details class="header-popover header-organization" hidden><summary aria-label="Organisation" title="Changer d’organisation">'+
    '<span class="header-organization-mark" aria-hidden="true"></span><span class="header-organization-copy"><strong></strong><small></small></span>'+icon('chevron')+'</summary>'+
    '<section class="header-panel" aria-label="Sélecteur d’organisation"><label class="header-organization-search">'+icon('search')+
    '<input type="search" aria-label="Rechercher une organisation" placeholder="Rechercher une organisation"></label><div class="header-organization-list"></div></section></details>');
  host.insertAdjacentHTML('beforeend',
    '<details class="header-popover header-notifications"><summary class="header-icon" aria-label="Notifications" title="Notifications">'+icon('bell')+
    '<span class="header-count" aria-hidden="true" hidden></span></summary><section class="header-panel" aria-labelledby="notification-title"><div class="header-panel-heading"><h2 id="notification-title">Notifications</h2><p class="header-context"></p></div><div class="header-alerts"></div></section></details>'+
    '<details class="header-popover header-account"><summary class="header-icon" aria-label="Compte utilisateur" title="Compte utilisateur">'+icon('user')+
    '</summary><section class="header-panel" aria-label="Compte utilisateur"><div class="header-panel-heading"><h2 data-account-name>Mon accès Studio</h2><p data-account-role></p></div><div class="header-account-actions"></div></section></details>');

  const notifications = host.querySelector('.header-notifications');
  const account = host.querySelector('.header-account');
  const organization = header.querySelector('.header-organization');
  const organizationSummary = organization.querySelector('summary');
  const organizationSearch = organization.querySelector('input');
  const organizationList = organization.querySelector('.header-organization-list');
  const organizationLogo = header.querySelector('a img').getAttribute('src');
  const actions = account.querySelector('.header-account-actions');
  let alertMarkup = '', accountMarkup = '', accessAction, signOutAction;
  let organizationModel, organizationItems=[], loadingOrganizations=false, organizationError=false;

  function organizationMark(name){
    if(!name)return icon('network');
    if(StudioDirectory.organizationId(name)==='nanotera')return '<img src="'+esc(organizationLogo)+'" alt="" width="34" height="34">';
    return esc(name.split(/[\s.-]+/).filter(Boolean).slice(0,2).map(word=>word[0]).join('').toLocaleUpperCase('fr'));
  }
  function drawOrganizations(){
    if(!organizationModel)return;
    const {name,role}=organizationModel;
    const term=organizationSearch.value.trim().normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr');
    const list=organizationItems.filter(org=>org.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr').includes(term));
    const choose=(org,label)=>{
      const selected=StudioDirectory.organizationId(org)===StudioDirectory.organizationId(name);
      return '<button type="button" class="header-organization-option" data-organization="'+esc(org)+'"'+(selected?' aria-current="true"':'')+'>'+
        '<span class="header-organization-mark" aria-hidden="true">'+organizationMark(org)+'</span><span class="header-organization-copy"><strong>'+esc(label)+'</strong>'+
        (org?'<small>'+esc(role)+'</small>':'')+'</span>'+(selected?icon('check'):'')+'</button>';
    };
    organizationList.innerHTML=list.map(org=>choose(org,org)).join('')+
      (term&&!list.length?'<p class="header-empty" role="status">Aucune organisation ne correspond.</p>':'')+
      (loadingOrganizations?'<p class="header-empty" role="status">Chargement des organisations…</p>':'')+
      (organizationError?'<p class="header-empty" role="status">Annuaire des organisations indisponible.</p>':'')+
      '<div class="header-organization-overview">'+choose('','Toutes les organisations')+'</div>';
  }
  function organizationPicker(model){
    organization.hidden=!model;
    if(!model){organization.open=false;organizationModel=null;return;}
    organizationModel=model;
    const label=model.name||'Toutes les organisations';
    organizationSummary.setAttribute('aria-label','Organisation : '+label);
    organizationSummary.querySelector('.header-organization-mark').innerHTML=organizationMark(model.name);
    organizationSummary.querySelector('strong').textContent=label;
    organizationSummary.querySelector('small').textContent=model.role;
    if(Array.isArray(model.choices)){
      organizationItems=model.choices;
      if(organization.open&&!organizationList.contains(document.activeElement))drawOrganizations();
    }
  }
  organization.addEventListener('toggle',async()=>{
    if(!organization.open){organizationSearch.value='';return;}
    if(!organizationModel)return;
    organizationError=false;
    const {name,choices}=organizationModel;
    organizationItems=Array.isArray(choices)?choices:name?[name]:[];
    loadingOrganizations=typeof choices==='function';
    drawOrganizations();
    organizationSearch.focus({preventScroll:true});
    if(!loadingOrganizations)return;
    try{
      const items=await choices();
      if(organizationModel?.choices!==choices)return;
      const merged=new Map(items.map(item=>[StudioDirectory.organizationId(item),item]));
      if(name)merged.set(StudioDirectory.organizationId(name),name);
      organizationItems=[...merged.values()].sort((a,b)=>a.localeCompare(b,'fr'));
    }catch{if(organizationModel?.choices===choices)organizationError=true;}
    finally{loadingOrganizations=false;if(organization.open&&organizationModel?.choices===choices)drawOrganizations();}
  });
  organizationSearch.addEventListener('input',drawOrganizations);
  organizationList.addEventListener('click',event=>{
    const choice=event.target.closest('[data-organization]');
    if(!choice||!organizationModel)return;
    const {name,onSelect}=organizationModel;
    organization.open=false;
    organizationSummary.focus();
    if(StudioDirectory.organizationId(choice.dataset.organization)!==StudioDirectory.organizationId(name))onSelect(choice.dataset.organization);
  });

  function alerts(items, context, empty = 'Aucune notification à traiter.') {
    notifications.hidden=items===null;
    if(items===null){notifications.open=false;return;}
    const count = notifications.querySelector('.header-count');
    const label = items.length ? 'Notifications · '+items.length+' à traiter' : 'Notifications';
    notifications.querySelector('summary').setAttribute('aria-label',label);
    count.textContent=items.length>99?'99+':items.length;
    count.hidden=!items.length;
    notifications.querySelector('.header-context').textContent=context;
    const markup=items.length?'<ul>'+items.map(({label,detail,href,urgent})=>
      '<li><a href="'+esc(href)+'" class="header-alert'+(urgent?' is-urgent':'')+'"><span><strong>'+esc(label)+'</strong><small>'+esc(detail)+'</small></span>'+icon('arrow')+'</a></li>').join('')+'</ul>':
      '<p class="header-empty">'+esc(empty)+'</p>';
    if(markup!==alertMarkup){notifications.querySelector('.header-alerts').innerHTML=markup;alertMarkup=markup;}
  }

  function profile({name,role,active,rights,onAccess,onSignOut,signOutLabel='Se déconnecter'}) {
    account.querySelector('[data-account-name]').textContent=name||'Mon accès Studio';
    account.querySelector('[data-account-role]').textContent=role;
    accessAction=onAccess;
    signOutAction=onSignOut;
    const markup=(onAccess?'<button type="button" data-header-action="access" aria-haspopup="dialog" aria-controls="acces-dialog">'+(active?'Changer de code d’accès':'Saisir un code d’accès')+'</button>':'')+
      (rights?'<a href="'+esc(rights)+'">Utilisateurs et droits</a>':'')+
      (onSignOut?'<button type="button" data-header-action="signout">'+esc(signOutLabel)+'</button>':'');
    if(markup!==accountMarkup){actions.innerHTML=markup;accountMarkup=markup;}
  }

  const accessKeys=['bos-code','bos-role','bos-nom'];
  function getAccess(){
    try{const [code,role,name]=accessKeys.map(k=>localStorage.getItem(k));return {code,role,name};}
    catch{return {};}
  }
  function clearWorkspaces(){
    try{
      for(const key of Object.keys(localStorage)){
        if(/^studio\.operations\.v1\.(?:partage|archive)\./.test(key))localStorage.removeItem(key);
      }
    }catch{}
  }
  function rememberAccess(code, {role,nom}){
    try{
      if(getAccess().code!==code)clearWorkspaces();
      [code,role||'',nom||''].forEach((value,i)=>localStorage.setItem(accessKeys[i],value));
    }catch{}
  }
  function forgetAccess(){
    clearWorkspaces();
    try{accessKeys.forEach(k=>localStorage.removeItem(k));}catch{}
  }
  const roleLabel = role => ({responsable:'Responsable',editeur:'Éditeur'})[role]||'Consultation';

  document.body.insertAdjacentHTML('beforeend','<dialog id="acces-dialog" aria-labelledby="acces-titre"><form id="acces-form">'+
    '<h2 id="acces-titre">Accès à Studio</h2><p id="acces-profil" class="small muted" hidden></p><label for="acces-code">Code d’accès</label>'+
    '<input id="acces-code" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" aria-describedby="acces-erreur" required autofocus>'+
    '<p id="acces-erreur" class="ferr issue" role="alert"></p><div class="access-actions"><button type="button" class="btn act" id="acces-annuler">Annuler</button>'+
    '<button type="submit" class="btn pri act primary" id="acces-valider">Valider le code</button></div></form></dialog>');
  const dialog=document.getElementById('acces-dialog');
  const form=dialog.querySelector('form');
  const input=form.querySelector('input');
  const error=form.querySelector('[role=alert]');
  const submit=form.querySelector('[type=submit]');
  dialog.querySelector('#acces-annuler').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{form.onsubmit=null;form.reset();});
  function openAccess(current, verify) {
    if(dialog.open)return;
    form.reset();
    error.textContent='';
    input.removeAttribute('aria-invalid');
    submit.disabled=false;
    submit.textContent='Valider le code';
    const label=dialog.querySelector('#acces-profil');
    label.hidden=!current;
    label.textContent=current?'Profil actuel · '+current:'';
    form.onsubmit=async event=>{
      event.preventDefault();
      if(submit.disabled)return;
      const code=input.value.trim();
      if(!code){input.value='';input.reportValidity();return;}
      const request=form.onsubmit;
      submit.disabled=true;
      submit.textContent='Vérification…';
      error.textContent='';
      input.removeAttribute('aria-invalid');
      try{
        const apply=await verify(code);
        if(!dialog.open||form.onsubmit!==request)return;
        await apply();
        dialog.close();
      }catch(e){
        if(!dialog.open||form.onsubmit!==request)return;
        error.textContent=e.message;
        if(e.status===403)input.setAttribute('aria-invalid','true');
        submit.disabled=false;
        submit.textContent='Valider le code';
        input.focus();
        input.select();
      }
    };
    dialog.showModal();
  }

  for(const panel of [organization,notifications,account])panel.addEventListener('toggle',()=>{
    if(!panel.open)return;
    for(const other of header.querySelectorAll('details[open]'))if(other!==panel)other.open=false;
  });
  document.addEventListener('click',event=>{
    for(const panel of [organization,notifications,account]){
      if(panel.open&&(!panel.contains(event.target)||event.target.closest('a,[data-header-action]')))panel.open=false;
    }
    if(event.target.closest('.header-panel a')) (document.getElementById('work')||window).scrollTo({top:0});
    const action=event.target.closest('[data-header-action]')?.dataset.headerAction;
    if(action==='signout'){account.querySelector('summary').focus();signOutAction?.();}
    if(action==='access'){account.querySelector('summary').focus();accessAction?.();}
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||document.querySelector('dialog[open]'))return;
    const open=header.querySelector('.header-popover[open]');
    if(open){open.open=false;open.querySelector('summary').focus();event.preventDefault();}
  });

  return {alerts,profile,organizationPicker,getAccess,rememberAccess,forgetAccess,roleLabel,openAccess};
})();
