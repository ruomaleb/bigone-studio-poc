import {creativeSelection} from './creative-selection.mjs?v=20261214.3';
import {downloadBlob} from './kit-export.mjs?v=20261214.3';
import {promoProducts} from '../server/promo-flows.mjs?v=20261214.1';
import {compositionBlocker} from '../server/edition.mjs?v=20261214.1';
import {isSupportTypology, supportTypologies} from '../server/support-typologies.mjs?v=20261214.3';
import {supportMatrix,mountSupportMatrix,assignmentChanges,updateMatrixPreview,downloadMatrixChanges} from './support-matrix.mjs?v=20261214.4';
import {kitColumns} from '../server/kit.mjs?v=20261214.1';
import {operationCatalogue,productionSupportName} from '../server/catalogue.mjs?v=20261129.9';
import {isBricoDemo,versionLabel,versionOptions} from '../server/brico.mjs?v=20261129.3';
import {shopYear,shopView,shopPayload,pilotFrame,kitView,kitReviewView,mountKit,kitAction} from './kit.mjs?v=20261214.4';
import {monitor} from './monitor.mjs?v=20261214.4';
import {openCataloguePreview} from './catalogue-preview.mjs?v=20261214.4';
import {editorController} from './editor.mjs?v=20261214.4';
import {productionLabels,productionRoute} from './production-steps.mjs?v=20261214.4';
import {countPdfPages} from './proof-file.mjs?v=20261129.5';
import {nextRound,pdfLimit,pdfProofs,posterOffers} from '../server/edition.mjs?v=20261214.1';
import {axes, matches, targetPlan, participantsOf, projectCatalog} from '../server/targeting.mjs';
import {
  blank,
  eligible,
  pageFor,
  inScope,
  impactedVersions,
  commonPlan,
  localVariantPrices
} from '../server/model.mjs?v=20261214.1';
import {
  esc,
  info,
  participants,
  pim,
  productForm,
  priorityNames,
  supports,
  route,
  link,
  btn,
  field,
  sel,
  tag,
  submit,
  checks,
  filterStores,
  euros
} from './views.mjs?v=20261214.4';
import {
  setupChat
} from './chat.mjs?v=20261214.4';
const apiRoot = 'https://bigone-studio-operations.github-46e.workers.dev';
const $ = s => document.querySelector(s),
  params = new URLSearchParams(location.search);
$('#skip-main').addEventListener('click',event=>{
  event.preventDefault();
  $('#main').focus();
});
const slot = params.get('participant'), reviewerSlot=params.get('relecture'), kitSlot=params.get('epreuve'),
  opId=params.get('op')||((slot||reviewerSlot||kitSlot)?StudioDirectory.legacyInvitationOperation:null),
  example = StudioDirectory.example(opId),
  archive = params.get('mode') === 'archive',
  shared = archive || params.get('mode') === 'partage' || !example;
const storageKey = 'studio.operations.v1.' + (kitSlot ? 'epreuve.'+opId+'.'+kitSlot : reviewerSlot ? 'relecture.'+opId+'.'+reviewerSlot : slot ? 'magasin.' + slot + (example?.legacyStorage ? '' : '.' + opId) : shared ? (archive?'archive.':'partage.') + opId : example?.legacyStorage ? 'essai' : 'essai.' + opId);
const pilotRequest=params.get('parcours')==='production' && !slot && !reviewerSlot && !kitSlot && !shared;
const sessionKey=storageKey+(params.get('parcours')==='production'?'.production':'');

const sections = [
  ['Préparation', [
    ['informations', 'Informations'],
    ['participants', 'Participants'],
    ['supports', 'Supports à préparer']
  ]],
  ['Produits', [
    ['produits', 'Références'],
    ['supports?vue=matrice', 'Affectations']
  ]],
  ['Production', [
    ['production', 'Supports et BAT'],
    ['flux', 'Flux']
  ]]
];
const names = Object.fromEntries(sections.flatMap(x => x[1]).concat([
  ['configurer', 'Administration de la mécanique'],
  ['participation', 'Ma participation']
]));
const groupFor = page => page === 'configurer' || page === 'participation' ? 0 : Math.max(0, sections.findIndex(([, l]) => l.some(x => x[0] === page)));
let ctx = null,
  key = '',
  groupState = sections.map(() => true),
  lastPage = '',
  pending = false,
  dialogSave = null;
let timer;
let flowFiltersOpen=false;

function notify(text) {
  $('#notice').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => $('#notice').textContent = '', 5200)
}

function readStore(name) {
  try {
    return localStorage.getItem(name)
  } catch {
    return null
  }
}

function writeStore(name, v) {
  try {
    localStorage.setItem(name, v)
  } catch {}
}
async function api(path, data = {}) {
  let r;
  try {
    r = await fetch(apiRoot + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(path === '/ask' ? 60000 : 25000)
    })
  } catch {
    throw Error('Connexion au serveur interrompue. Réessayez pour enregistrer votre action.')
  }
  const b = await r.json();
  if (!r.ok) throw Object.assign(new Error(b.error || 'Demande refusée.'), {
    status: r.status
  });
  return b
}
const editor=editorController({context:()=>ctx, save, api, notify, render});
const chat = setupChat(() => ctx, api, notify);
const matrixDraft = new Map();
let matrixSaving = false;

function newKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('')
}

function current() {
  const [p, q] = location.hash.slice(1).split('?');
  return {
    page: ctx?.role === 'magasin' ? 'participation' : Object.hasOwn(names, p) ? p : 'informations',
    q: new URLSearchParams(q || '')
  }
}

function summaryFrame(pg, q) {
  const t = ctx.state.stores.find(x => x.id === q.get('id')) || participantsOf(ctx.state)[0];
  if ((!t || t.targeted === false) && pg === 'participation') return '<section class="sheet">Aucun participant affecté.</section>';
  return '<div class="hrow sectionhead"><h2>' + esc(names[pg]) + '</h2>' + (ctx.role === 'enseigne' ? link('#participants', 'Revenir aux participants') : '') +
    '</div><iframe src="participants/?v=20261214.4" class="wizard" title="Choix des participants"></iframe>'
}

function selectedProduct() {
  const {
    page,
    q
  } = current();
  return page === 'produits' ? ctx.state.products.find(x => x.id === q.get('id')) : null;
}

function operationRecord() {
  const p = selectedProduct();
  if (!p) return null;
  const s = ctx.state;
  const pieces = s.supports.filter(x => x.products.includes(p.id)).map(x => ({
    name: productionSupportName(s,x),
    detail: [!pageFor(x,p)?'À placer':x.pages > 1 ? 'Page ' + pageFor(x, p) : '', x.review?'À revoir':x.state].filter(Boolean).join(' · '),
    href: route('production', {
      id: x.id,
      ...(x.pages > 1 ? {
        page: pageFor(x, p)
      } : {})
    })
  }));
  for(const column of kitColumns(s).filter(c=>c.products.includes(p.id))){
    pieces.push({name:column.name,detail:column.state||'Atelier digital',href:route('production',{vue:'kit',format:column.kitFormat})});
  }
  const {source}=operationCatalogue(s)||{};
  if(source?.homeOffers?.includes(p.id)){
    for(const [edition,name,version] of source.editions||[]){
      if(promoProducts(s,version,'BigOne').some(item=>item.id===p.id))pieces.push({name:'Accueil E-catalogue · '+name,detail:'Visuel de l’édition '+edition,href:route('flux',{vue:'visuels',edition})});
    }
  }
  const exports = s.flows.filter(f => promoProducts(s,f.v,f.name).some(item=>item.id===p.id)).map(f => ({
    name: f.name,
    detail: 'Flux · ' + versionLabel(s,f.v) + ' · ' + f.stage,
    href: route('flux', {
      id: f.id
    })
  }));
  return {
    key: s.op.id + '/' + p.id,
    name: p.name,
    operation: s.op.title,
    closed: !!s.op.closed,
    description: p.description || '',
    facts: [
      ['Référence', p.ref || p.id],
      ['Marque', p.brand || 'À renseigner'],
      ['Rayon', p.rayon || 'À renseigner'],
      ['Conditionnement', p.pack || 'À renseigner'],
      ['Prix national TTC', euros(p.price)],
      ['Priorité de l’offre', priorityNames[p.priority] || 'Standard'],
      ['Versions commerciales', p.versions.map(id=>versionLabel(s,id)).join(' · ') || 'À affecter'],
      ['Mentions', p.note]
    ],
    media: window.StudioProductSheet.mediaFor(p, s.op.id),
    supports: [...pieces, ...exports]
  };
}
const productDialog = $('#product-dialog');
const operationSheet = window.StudioProductSheet.create(productDialog, {
  reload: operationRecord,
  edit: host => {
    host.innerHTML = productForm(ctx.state, selectedProduct());
  },
  saveMedia: media => save('productMedia', {
    id: selectedProduct().id,
    media
  }, false),
  close: record => {
    const {
      page,
      q
    } = current();
    if (page === 'produits' && record && record.key === ctx.state.op.id + '/' + q.get('id')) {
      const id = q.get('id');
      q.delete('id');
      history.replaceState(null, '', route(page, Object.fromEntries(q)));
      const source = [...document.querySelectorAll('#content a')].find(a => new URLSearchParams(a.hash.split('?')[1]).get('id') === id);
      source?.focus({
        preventScroll: true
      });
    }
  }
});

function operationDirectory(destination){
  const page=destination.split('?')[0];
  const kind=page==='produits'?'produits':['production','flux'].includes(page)?'assets':page==='supports'?'supports':'operations';
  const q=new URLSearchParams({destination});
  if(params.get('parcours')==='production')q.set('parcours','production');
  if(opId)q.set('mode',shared?'partage':'essai');
  else if(params.get('mode')==='essai')q.set('mode','essai');
  return {kind, q, href:'../#contenus--'+kind+'?'+q};
}
let directoryList;
async function availableOperations(){
  const access=Boolean(readStore('bos-code'));
  if(directoryList?.access!==access){
    const request=StudioDirectory.readDocs({col:'eq.operations',select:'id,data'},AbortSignal.timeout(8000))
      .then(rows=>projectCatalog({operations:rows.map(({id,data})=>({...data,id})),supports:[],magasins:[]},access).operations);
    directoryList={access,request};
    request.catch(()=>{if(directoryList?.request===request)directoryList=null;});
  }
  return directoryList.request;
}
async function dossierOrganizations(){return StudioDirectory.organizations(await availableOperations());}
function operationMenu(page, operation) {
  const {kind,q,href} = operationDirectory(page);
  return {title:operation.title, directory:href, choices:async () => {
    const operationList=await availableOperations();
    const role = readStore('bos-role');
    const organization=StudioDirectory.organizationId(operation.network);
    return operationList.filter(o=>o.id!==operation.id && StudioDirectory.suivi(o) &&
      (!organization||StudioDirectory.organizationId(StudioDirectory.organizationName(o))===organization) &&
      (page!=='flux' || !o.cloture || role==='responsable'))
      .sort((a,b)=>Number(Boolean(a.cloture))-Number(Boolean(b.cloture)) || a.nom.localeCompare(b.nom,'fr'))
      .map(o=>({label:o.nom,href:'../'+StudioDirectory.target(kind,o,q,role)}));
  }};
}
function dossierMenu(page) {
  const role=ctx?.role || (kitSlot||reviewerSlot?'relecteur':slot?'magasin':'enseigne');
  StudioNavigation.settings(role==='enseigne'?{network:'../#administration--magasins',
    mechanics:ctx&&!ctx.state.op.closed?'#configurer':null,active:page==='configurer'?'mechanics':null}:{});
  if(role==='enseigne'){
    const urls={pilotage:'../#accueil',preparation:'#informations',produits:'#produits',production:'#production'};
    const items=StudioNavigation.spaces(urls);
    if(ctx){
      for(const [index,[key,entries]] of sections.entries()){
        if(entries.length<2)continue;
        const item=items.find(item=>item.label===key);
        item.group={index,open:groupState[index],items:entries,current:page==='participation'?'participants':page};
      }
    }
    StudioNavigation.draw(items,page==='configurer'?null:['preparation','produits','production'][groupFor(page)],ctx && operationMenu(page,ctx.state.op));
  }else if(role==='magasin'){
    const year=current().q.get('vue')==='annee';
    const items=[{key:'preparation',label:'Ma participation',href:'#participation'}];
    if(ctx?.state.config.productionPilot)items.push({key:'pilotage',label:'Mon année',href:'#participation?vue=annee'});
    StudioNavigation.draw(items,year?'pilotage':'preparation');
  }else{
    StudioNavigation.draw([{key:'production',label:'BAT à relire',href:kitSlot?'#bat':route('production',{id:reviewerSlot,atelier:'bat',page:1})}],'production');
  }
  if(role!=='enseigne')$('.op-brand').removeAttribute('href');
}
function dossierHeader(){
  const {code,role,name}=StudioHeader.getAccess();
  const limited=Boolean(slot||reviewerSlot||kitSlot);
  const state=ctx?.state;
  const accountRole=slot?'Magasin':limited?'Relecteur':role?StudioHeader.roleLabel(role):
    ctx?.workspace.startsWith('shared:')?'Responsable':archive?'Archives':ctx?'Démonstration':'Consultation';
  StudioHeader.organizationPicker(limited?null:{name:state?.op.network||StudioDirectory.selectedOrganization(),role:accountRole,
    choices:dossierOrganizations,onSelect:organization=>{
      StudioDirectory.selectOrganization(organization);
      const {page}=current();
      location.assign(operationDirectory(page==='configurer'?'informations':page).href);
    }});
  StudioHeader.profile({name:slot?state?.stores[0]?.name:limited?null:name,role:accountRole,active:!!code,
    rights:limited?null:'../#administration--droits',onAccess:limited?null:showDossierAccess,
    onSignOut:!limited&&(code||shared&&ctx)?()=>{StudioHeader.forgetAccess();location.assign('../#accueil');}:null});
  if(limited){StudioHeader.alerts(null);return;}
  if(!state){StudioHeader.alerts([],'Dossier d’opération','Ouvrez le dossier pour consulter ses notifications.');return;}
  const alerts=[];
  if(!state.op.closed){
    const date=new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris'}).format(new Date());
    for(const task of state.tasks.filter(t=>!t.done&&t.due&&t.due<date).sort((a,b)=>a.due.localeCompare(b.due))){
      const support=state.supports.find(x=>x.id===task.support);
      alerts.push({label:'Jalon en retard',detail:[support?.name,task.name,task.due.split('-').reverse().join('/')].filter(Boolean).join(' · '),
        href:route('informations',{jalons:'1',etat:'ouvert',support:support?.id}),urgent:true});
    }
    for(const flow of state.flows.filter(f=>f.review||f.stage==='À corriger')){
      alerts.push({label:'Flux à vérifier',detail:flow.name,href:route('flux',{id:flow.id}),urgent:true});
    }
    for(const support of state.supports.filter(x=>x.state==='En revue'||x.state==='En corrections'||x.review||compositionBlocker(x))){
      const proofs=pdfProofs(support);
      const label=compositionBlocker(support)?'Composition à vérifier':support.state==='En revue'&&!support.review?'BAT à relire':'Support à revoir';
      alerts.push({label,detail:productionSupportName(state,support),
        href:productionRoute(support,compositionBlocker(support)?'fer':proofs.length?'bat':'suivi')});
    }
    const waiting=state.engagementsOpened?filterStores(state,'attente').length:0;
    if(waiting)alerts.push({label:waiting===1?'1 engagement en attente':waiting+' engagements en attente',
      detail:'Participants de l’opération',href:route('participants',{filtre:'attente'})});
  }
  StudioHeader.alerts(alerts,state.op.title);
}
const dateFormatter = new Intl.DateTimeFormat('fr-FR',{day:'numeric', month:'short',year:'numeric',timeZone:'UTC'});
function operationPeriod({start,end}) {
  const format = d => d && Number.isFinite(Date.parse(d)) ? dateFormatter.format(new Date(d)) : '';
  const dates = [format(start),format(end)].filter(Boolean);
  return dates[0]===dates[1] ? dates[0] || 'Dates à préciser' : dates.join(' – ');
}

function render() {
  if (!ctx) return;
  dossierHeader();
  if(ctx.role==='relecteur-kit'){
    $('#ai').hidden=true;$('#open-ai').hidden=true;
    dossierMenu('production');
    $('#main').innerHTML=kitReviewView(ctx.state,current().q);mountKit(ctx.state,api);
    $('#main .sectionhead').insertAdjacentHTML('beforeend',StudioNavigation.focusButton());
    document.title='BAT digital · '+ctx.state.op.title;return;
  }
  const s = ctx.state,
    {
      page,
      q
    } = current(),
    shop = ctx.role === 'magasin',
    matrix = page==='supports' && q.get('vue')==='matrice',
    destination = matrix ? 'supports?vue=matrice' : page;
  if (lastPage !== destination) groupState[groupFor(destination)] = true;
  lastPage = destination;
  dossierMenu(ctx.role==='relecteur'?'production':destination);
  document.title = names[destination] + ' · ' + s.op.title + ' · BigOne Studio';
  const atelier=(page==='production'||ctx.role==='relecteur')&&editor.current();
  const digitalBat=page==='production' && s.kit && q.get('vue')==='bat';
  if(!atelier&&!digitalBat&&!matrix)StudioNavigation.focusMode(false);
  $('#main').classList.toggle('ed-main',!!atelier);
  if(atelier){
    if(ctx.role==='relecteur'){$('#open-ai').hidden=true;$('#ai').hidden=true;}
    document.title=productionLabels[atelier.mode]+' · '+productionSupportName(atelier.s,atelier.x)+' · BigOne Studio';
    $('#main').innerHTML=editor.html(atelier);editor.mounted(atelier);
    if(productDialog.open)productDialog.close();
    if(ctx.role!=='relecteur')chat.render();
    return;
  }
  const content = {
    informations: () => info(s,q),
    participants: () => participants(s,q),
    supports: () => q.get('vue')==='matrice' ? supportMatrix(s,q,matrixDraft,matrixSaving) : supports(s,q),
    produits: () => pim(s, q),
    production: () => s.kit && ['kit','bat','remises'].includes(q.get('vue')) ? kitView(s,q) : supports(s,q,true),
    flux: () => monitor(s,q),
    configurer: () => s.op.closed ? info(s,q) : summaryFrame(page, q)+(s.kit?pilotFrame(s,true):''),
    participation: () => shop && isBricoDemo(s) && !s.engagementsOpened ? '<section class="sheet">Les engagements ne sont pas encore ouverts.</section>' : s.config.productionPilot && shop && q.get('vue')==='annee' ? shopYear(s,shopDossiers) : s.config.productionPilot ? shopView(s,q.get('id'),shop) : summaryFrame(page,q)
  } [page]();
  $('#main').innerHTML = '<div class="ophead"><div><h1>' + esc(s.op.title) +
    '</h1><div class="meta"><span>' + esc(shop ? s.stores[0].name : s.op.network) + '</span> · <span>' + esc(operationPeriod(s.op)) +
    '</span> · <span>' + esc(s.op.scope) + '</span></div></div>' + tag(s.op.closed?'Dossier clôturé':ctx.workspace.startsWith('shared:') ? 'Dossier partagé' : 'Dossier de démonstration',
      'violet') + '</div><div><div id="content">' + content + (!shop &&
      (ctx.workspace.startsWith('shared:')||s.op.closed) ? '<p>' + link('../?classique=1#preparation--' + encodeURIComponent(s.op.id) + '--cadrage', 'Outils du dossier d’origine',
        'quiet') + '</p>' : '') + '</div></div>';
  if(s.kit && page==='production' && q.has('vue'))mountKit(s,api);
  if(matrix)mountSupportMatrix();
  if(digitalBat||matrix)$('#content .sectionhead')?.insertAdjacentHTML('beforeend',StudioNavigation.focusButton());
  const view=q.get('vue');
  const search=page==='produits'?['.pim-list tbody tr','Rechercher un produit','.pim-list a[href^="#produits"]']:
    page==='participation'?(view==='annee'?['tbody tr','Filtrer mes opérations']:['#kit-response fieldset > label','Filtrer mes choix']):
    page==='flux'?({editions:['tbody tr','Filtrer les éditions'],visuels:['.kit-gallery > a','Filtrer les visuels']})[view]:
    page==='production'&&view==='remises'?['.inset','Filtrer les bordereaux']:null;
  const flowToggle=$('[data-flow-toggle]');
  if(flowToggle)flowToggle.setAttribute('aria-expanded',String(flowFiltersOpen));
  if(search)StudioNavigation.addSearch($('#main'),search);
  if(shop && s.config.productionPilot && q.get('vue')==='annee' && !shopLoaded)loadShopYear();
  chat.render();
  const record=shop?null:operationRecord();
  if(record)operationSheet.open(record);
  else if(productDialog.open)productDialog.close();
}
let shopLoaded=false,shopDossiers=[];
async function loadShopYear(){
  shopLoaded=true;
  const t=ctx.state.stores[0];
  const candidates=Object.keys(localStorage).filter(k=>k!==sessionKey && (k==='studio.operations.v1.magasin.'+t.id || k.startsWith('studio.operations.v1.magasin.'+t.id+'.')));
  const accepted=await Promise.all(candidates.map(async k=>{
    try{
      const r=await fetch(apiRoot+'/read',{method:'POST',headers:{Authorization:'Bearer '+readStore(k),'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)});
      if(!r.ok)return null;
      const other=await r.json(),op=other.state;
      if(other.role!=='magasin'||op.op.id===ctx.state.op.id||op.op.network!==ctx.state.op.network||op.stores[0]?.id!==t.id||op.stores[0].name!==t.name)return null;
      return {s:op,href:'?participant='+encodeURIComponent(t.id)+'&op='+encodeURIComponent(op.op.id)+(op.config.productionPilot?'&parcours=production':'')+'#participation'};
    }catch{return null;}
  }));
  shopDossiers=accepted.filter(Boolean);
  if(current().q.get('vue')==='annee')render();
}
async function refresh() {
  ctx = await api('/read');
  render()
}
async function save(action, payload, refreshUI = true) {
  let r;
  try {
    r = await api('/change', {
      action,
      payload,
      revision: ctx.revision
    })
  } catch (e) {
    if (e.status === 409) {
      ctx = await api('/read');
      if (refreshUI) render()
    }
    throw e
  }
  ctx = r;
  if (refreshUI) render();
  return r;
}

function modal(title, html, handler, label = 'Enregistrer') {
  dialogSave = handler;
  $('#modalcontent').innerHTML = '<h2>' + esc(title) + '</h2>' + html + '<p class="issue" role="alert"></p><div class="actions">' + (handler ? submit(label) : '') +
    btn('close', 'Fermer') + '</div>';
  if (!$('#modal').open) $('#modal').showModal()
}
$('#modalform').addEventListener('submit', async e => {
  e.preventDefault();
  if (!dialogSave) return;
  const b = e.submitter;
  if (b) b.disabled = true;
  const action = dialogSave;
  try {
    await action(new FormData(e.target));
    if (dialogSave === action) $('#modal').close()
  } catch (x) {
    $('#modal .issue').textContent = x.message
  } finally {
    if (b) b.disabled = false
  }
});
const pairs = (a, b) => a.map(x => [x[b], x.name]);

function formInfo() {
  const o = ctx.state.op;
  modal('Informations de l’opération', '<div class="fields">' + [
      ['title', 'Nom'],
      ['network', 'Réseau'],
      ['scope', 'Portée'],
      ['owner', 'Pilote enseigne'],
      ['contact', 'Contact agence'],
      ['start', 'Début'],
      ['end', 'Fin']
    ].map(([k, n]) => field(k, n, o[k], ['start', 'end'].includes(k) ? 'date' : 'text', ['title', 'start', 'end'].includes(k) ? 'required' : '')).join('') +
    '</div><label class="field">Objectif commercial<textarea name="objective">' + esc(o.objective) + '</textarea></label>', d => save('info', Object.fromEntries(
      d)))
}

function download(f) {
  const head = ['reference', 'libelle', 'conditionnement', 'prix_ttc', 'version'];
  const safe = x => {
    let s = String(x ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"'
  };
  const csv = [head, ...f.rows.map(x => head.map(k => x[k]))].map(r => r.map(safe).join(';')).join('\r\n');
  const u = URL.createObjectURL(new Blob(['\uFEFF', csv], {
      type: 'text/csv;charset=utf-8'
    })),
    a = document.createElement('a');
  a.href = u;
  a.download = f.id + '-' + f.v + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1500)
}
async function perform(a, id) {
  const s = ctx?.state;
  if(a==='pilot-copy'){const url=new URL(location.href);url.hash=id;await navigator.clipboard.writeText(url.href);return notify('Lien Studio copié.');}
  if(a.startsWith('kit-'))return kitAction(a,id,{context:()=>ctx,api,save,modal,notify,refresh,adopt:v=>{ctx=v;}});
  if (a === 'close') return $('#modal').close();
  if (a === 'cancel-matrix') {
    if (!matrixSaving && matrixDraft.size) {matrixDraft.clear();render();}
    return;
  }
  if (a === 'retry') return init();
  if (a === 'export-matrix') return downloadMatrixChanges(s,matrixDraft);
  if (a === 'detachPoster') return modal('Dissocier les affiches',
    '<p>La sélection actuelle et la composition sont conservées. Les prochains changements de la page source n’auront plus d’effet sur ces affiches.</p>',
    ()=>save('detachPoster',{id}),'Dissocier');
  if (a === 'allowEmpty') return modal('Continuer sans produit',
    '<p>Le support reste actif sans offre. Contrôlez les textes et les images avant de transmettre le brief.</p>',
    ()=>save('allowEmpty',{id}),'Confirmer le support sans produit');
  if (a === 'creative-selection') {
    if(matrixDraft.size || matrixSaving)throw Error('Enregistrez les affectations avant de préparer la sélection Creative.');
    const x=s.supports.find(item=>item.id===id);
    if(!x)throw Error('Support introuvable.');
    return modal('Exporter pour Creative','<p><strong>'+esc(productionSupportName(s,x))+'</strong> · '+x.products.length+
      ' référence'+(x.products.length>1?'s':'')+' · Prix nationaux TTC</p>'+
      '<p>Dans <a href="https://bigone-creative.nanotinno.chatgpt.site/" target="_blank" rel="noopener noreferrer">BigOne Creative ↗</a>, ouvrez Produits PIM → Importer un catalogue et sélectionnez le fichier JSON.</p>'+
      '<p>Pour actualiser une création, cochez « Remplacer le catalogue de cette création ». Contrôlez ensuite les textes, les visuels et les calques liés aux références retirées.</p>'+
      '<p class="sub">Seule la sélection enregistrée de ce support est exportée. Aucun envoi automatique ni validation du BAT.</p>',
      async()=>{
        const fresh=await api('/read');
        if(fresh.revision!==ctx.revision){ctx=fresh;render();throw Error('Dossier actualisé. Fermez puis vérifiez la sélection avant de réessayer.');}
        const {name,blob}=creativeSelection(fresh.state,x);
        downloadBlob(blob,name);
        notify('Sélection prête à importer dans Creative.');
      },'Télécharger la sélection');
  }
  if (a === 'edit-info') return formInfo();
  if (a === 'open-engagements') {
    await save('openEngagements',{});
    return notify('Engagements ouverts.');
  }
  if (a === 'demo-replies') {
    await save('demoReplies',{});
    location.hash=route('participants',{filtre:'engagements'});
    return notify('Réponses des magasins témoins chargées.');
  }
  if (a === 'test-deposit') {
    await save('flow',{id,step:'test-deposit'});
    return notify('CSV déposé en recette.');
  }
  if (a === 'refresh') {
    await refresh();
    return notify('Réponses actualisées.')
  }
  if (a === 'new-product') {
    const versions = versionOptions(s);
    return modal('Ajouter une référence', field('id', 'Référence', '', 'text', 'required maxlength="60" pattern="[A-Za-z0-9_-]+"') + field('name', 'Libellé', '',
      'text', 'required') + field('pack', 'Conditionnement', '') + field('rayon', 'Rayon', '') + field('price', 'Prix national TTC (€)', '', 'number',
      'min=".01" step=".01"') + '<fieldset><legend>Versions éligibles</legend>' + checks('versions', versions, []) + '</fieldset>', async d => {
      await save('addProduct', {
        ...Object.fromEntries(d),
        versions: d.getAll('versions'),
        price: d.get('price') === '' ? null : Number(d.get('price'))
      });
      location.hash = route('produits', {
        id: d.get('id')
      })
    }, 'Créer la référence');
  }
  if (a === 'propose-device') {
    const {
      brochure,
      poster,
      item
    } = commonPlan(s);
    const line = (label, x, details) => '<p><strong>' + esc(label) + '</strong><br>' + esc(x ? 'Réutiliser « ' + x.name + ' » · ' + x.products.length +
      ' offres associées' : details) + '</p>';
    const prices = item ? '<p>Affiche A1 · ' + esc(euros(item.price)) + ' HT par affiche. ' + (item.on ? 'Le choix de quantité est déjà ouvert.' :
        'Son activation rouvrira les participations confirmées.') + '</p>' :
      field('price', 'Prix unitaire HT de l’affiche (€)', '', 'number', 'required min="0" step=".01"');
    return modal('Relire la proposition de dispositif', line('Prospectus commun', brochure,
        'Créer un prospectus A4 commun aux versions avec les produits affectés.') +
      line('Affiche A1', poster, 'Créer une affiche au format 594 × 841 mm. Les offres pourront être choisies dans son dispositif.') + prices +
      '<p>Chaque point de vente pourra saisir sa quantité d’affiches dans Ma participation.</p>', async d => {
        await save('commonPlan', {
          price: item ? item.price : Number(d.get('price'))
        });
        location.hash = route('supports', {
          id: commonPlan(ctx.state).poster.id
        });
        notify('Dispositif appliqué. Les quantités sont ouvertes aux participants.');
      }, 'Appliquer le dispositif');
  }
  if (a === 'new-device') {
    const versions = [
      ['Toutes', 'Toutes les versions'], ...versionOptions(s)
    ];
    const type = current().q.get('typologie') || '';
    return modal('Ajouter un support', sel('kind', 'Famille', [
        ['prospectus', 'Prospectus'],
        ['affiche', 'Affiche / PLV'],
        ['numerique', 'Support numérique'],
        ['flux', 'Flux']
      ], ['digital-proprietaire','publicite-digitale'].includes(type) ? 'numerique' : 'prospectus') +
      sel('typology','Typologie',[['','Choisir une typologie'],...Object.entries(supportTypologies)],type) +
      field('name', 'Nom du support', '', 'text', 'required') + field('format', 'Format', '') + field('pages', 'Nombre de pages', 1, 'number',
        'min="1" max="200"') +
      sel('v', 'Version commerciale', versions, 'Toutes') + field('note', 'Consignes', ''), async d => {
        const typology = d.get('typology');
        const isFlow = d.get('kind') === 'flux';
        if (!isFlow && !isSupportTypology(typology)) throw Error('Choisissez une typologie de support.');
        await save('device', {
          ...Object.fromEntries(d)
        });
        location.hash = isFlow ? '#flux' : route('supports',{typologie:type ? typology : ''});
      }, 'Enregistrer le dispositif');
  }
  if (a === 'derive-posters') {
    const [sourceId,index]=id.split('|'), page=Number(index);
    const source=s.supports.find(x=>x.id===sourceId);
    if(!source)throw Error('Catalogue introuvable.');
    const options=posterOffers(s,source,page).map(x=>[x.id,x.name]);
    return modal('Décliner en affiches A1', '<p>Une affiche par produit, avec son visuel, son prix et les dates de l’opération.</p>'+
      sel('mode','Lien avec la page source',[['copy','Copie initiale · indépendante'],['sync','Synchroniser les produits choisis']],'copy')+
      '<p class="sub">En mode synchronisé, les références choisies suivent leur présence sur cette page. Les autres produits ajoutés à la page restent indépendants.</p>'+
      '<fieldset><legend>Produits de la page '+page+' · 3 maximum</legend>'+checks('products',options,options.slice(0,3).map(([id])=>id))+'</fieldset>',async form=>{
      const products=form.getAll('products'),mode=form.get('mode');
      await save('derivePosters',{id:sourceId,page,products,mode},false);
      const result=ctx.state.supports.find(x=>x.posterSource?.id===sourceId && (x.posterSource.mode||'copy')===mode && x.posterSource.page===page &&
        x.posterSource.products.length===products.length && x.posterSource.products.every(id=>products.includes(id)));
      location.hash=productionRoute(result,'fer',1);
    },'Créer les affiches');
  }
  if (a === 'historic-flow') {
    const [fid, index] = id.split('|');
    const f = s.flows.find(x => x.id === fid)?.archive?.[index];
    if (f) return download({
      ...f,
      id: fid + '-archive-' + (Number(index) + 1)
    });
  }
  if (a === 'task') {
    const x = s.tasks.find(y => y.id === id);
    await save('task', {
      id,
      done: !x.done
    });
    return
  }
  if (a === 'schedule') return modal('Générer le rétroplanning', sel('id', 'Support', pairs(s.supports, 'id'), '') + field('due', 'Date de remise', '', 'date',
      'required') +
    '<p class="sub">Les jalons dépendent de la famille du support, de la pagination et des jours ouvrés. Un recalcul conserve les tâches terminées.</p>', d =>
    save('schedule', Object.fromEntries(d)));
  if (a === 'invite') {
    const r = await api('/invite', {
      store: id
    });
    const u = new URL('./', location.href);
    u.search = '?participant=' + encodeURIComponent(id) + '&op=' + encodeURIComponent(s.op.id)+(s.kit?'&parcours=production':'');
    u.hash = 'acces=' + r.key;
    return modal('Accès de ' + s.stores.find(t => t.id === id).name, '<p>Ce lien privé ouvre la réponse de ce seul point de vente pendant 60 jours.</p>' + field(
        'url', 'Lien du magasin', u.href, 'url', 'readonly') + '<div class="actions">' + btn('copy-invite', 'Copier le lien') +
      '<a class="act" target="_blank" rel="noopener noreferrer" href="' + esc(u.href) + '">Ouvrir l’espace magasin</a></div>')
  }
  if (a === 'copy-invite') {
    await navigator.clipboard.writeText($('#modal input[name=url]').value);
    return notify('Lien copié.')
  }
  if (a === 'reminder') {
    const list = filterStores(s, id).filter(t => !s.replies[t.id]?.confirmed && t.status !== 'non');
    if (!list.length) return notify('Aucun destinataire à relancer dans cette sélection.');
    return modal('Préparer une relance', sel('group','Destinataires',[['','Toute la sélection · '+list.length],...(s.targetGroups||[]).map(g=>[g.id,g.name+' · '+list.filter(t=>t.groupId===g.id).length]).filter(x=>!x[1].endsWith(' · 0'))], '') +
      '<label class="field">Brouillon<textarea name="text" rows="5" required>Bonjour, merci de confirmer votre participation à ' + esc(s.op.title) +
      ' et la quantité d’affiches A1 souhaitée pour votre magasin.</textarea></label>', d => save('reminder', {
        stores: list.filter(t=>!d.get('group') || t.groupId===d.get('group')).map(t=>t.id),
        text: d.get('text')
      }), 'Enregistrer le brouillon')
  }
  if (a === 'removeVariant') {
    const [sid, store] = id.split('|');
    return modal('Retirer la variante du support', '<p>La décision reste dans l’historique des BAT déjà relus.</p>', () => save('support', {
      id: sid,
      store,
      step: 'removeVariant'
    }), 'Retirer du dispositif');
  }
  if (a === 'variant') {
    const [sid, store] = id.split('|');
    const support = s.supports.find(x => x.id === sid),
      prices = localVariantPrices(s, support, store);
    const details = s.products.filter(p => Object.hasOwn(prices, p.id)).map(p => '<li>' + esc(p.name) + (pageFor(support,p)?' · page '+pageFor(support,p):' · à placer') + ' · ' + esc(euros(p
      .price)) + ' national → ' + esc(euros(prices[p.id])) + ' local TTC</li>').join('');
    return modal('Valider la variante locale', '<p>' + esc(s.stores.find(t => t.id === store).name) + ' · ' + esc(support.name) + ' · ' + esc(s.replies[store]
      .v) + '</p><ul>' + details + '</ul>', () => save('support', {
        id: sid,
        store,
        step: 'variant'
      }), 'Valider')
  }
  if (a === 'decision') {
    const [sid, step] = id.split('|');
    const title={'Validé':'Valider le PDF final','En corrections':'Demander une nouvelle version'}[step]||step;
    return modal(title, field('note', 'Commentaire de révision', '', 'text', step === 'En corrections' ? 'required' : ''), async d=>{
      await save('support',{id:sid,step,note:d.get('note')});
      const x=ctx.state.supports.find(v=>v.id===sid);
      if(step==='Nouvelle révision' && current().q.has('atelier')) location.hash=productionRoute(x,'suivi',1);
      if(step==='Validé' && current().q.has('atelier')) location.hash=productionRoute(x,'validation',1);
    }, 'Confirmer la décision')
  }
  if(a==='proof-upload'){
    const x=s.supports.find(v=>v.id===id),round=nextRound(x);
    return modal('Déposer le PDF du BAT '+round,
      '<p>Le PDF sera ouvert à la relecture. Taille maximale de 12 Mo et 200 pages.</p>'+field('bat','PDF mis en page','','file','accept="application/pdf,.pdf" required'),
      async d=>{
        const pdf=d.get('bat');
        if(!pdf?.size || pdf.size>pdfLimit) throw Error('Choisissez un PDF de 12 Mo maximum.');
        let pages;
        try{pages=await countPdfPages(pdf);}catch{throw Error('Ce PDF est illisible ou protégé. Déposez un PDF accessible.');}
        if(pages<1||pages>200) throw Error('Le PDF doit contenir entre 1 et 200 pages.');
        const content=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result.split(',')[1]);
          reader.onerror=()=>reject(Error('Impossible de lire le fichier.'));
          reader.readAsDataURL(pdf);
        });
        ctx=await api('/proof-upload',{id,revision:ctx.revision,name:pdf.name,content,pages});
        const destination=productionRoute(x,'bat',1);
        if(location.hash===destination) render(); else location.hash=destination;
        notify('BAT '+round+' ouvert à la relecture.');
      },'Déposer et ouvrir la relecture');
  }
  if (a === 'upload') return modal('Déposer un BAT',
    '<p>La pièce est conservée avec la révision. PDF, JPEG ou PNG, jusqu’à 1 Mo.</p><input name="bat" type="file" accept="application/pdf,image/png,image/jpeg" required>',
    async d => {
      const f = d.get('bat');
      if (!f || f.size > 1048576) throw Error('Choisissez un fichier de 1 Mo maximum.');
      const content = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result.split(',')[1]);
        r.onerror = rej;
        r.readAsDataURL(f)
      });
      ctx = await api('/upload', {
        id,
        revision: ctx.revision,
        content,
        name: f.name
      });
      render()
    }, 'Déposer');
  if (a === 'get-file') {
    const f = await api('/file', {
        id
      }),
      raw = atob(f.content),
      bytes = Uint8Array.from(raw, x => x.charCodeAt(0)),
      url = URL.createObjectURL(new Blob([bytes], {
        type: f.mime
      }));
    modal(f.name, '<a class="act" target="_blank" rel="noopener" href="' + esc(url) + '">Ouvrir le BAT</a> <a class="act" download="' + esc(f.name) + '" href="' +
      esc(url) + '">Télécharger</a>');
    $('#modal').addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 30000), {
      once: true
    });
    return
  }
  if (a === 'file') return modal('Associer un fichier', field('file', 'Adresse HTTPS du fichier de travail', '', 'url', 'required'), d => save('support', {
    id,
    step: 'file',
    file: d.get('file')
  }));
  if (a === 'download') return download(s.flows.find(f => f.id === id));
  if (a === 'deliver') return modal('Consigner la remise', field('receipt', 'Référence du reçu ou du dépôt', '', 'text', 'required'), d => save('flow', {
    id,
    step: 'deliver',
    receipt: d.get('receipt')
  }), 'Confirmer la remise');
  if (a === 'check' || a === 'generate') {
    await save('flow', {
      id,
      step: a
    });
    return notify(a === 'check' ? 'Contrôle terminé.' : 'Fichier généré.')
  }
}
document.addEventListener('click', async e => {
  const preview=e.target.closest('[data-catalogue-preview]');
  if (preview && ctx?.state) return openCataloguePreview($('#catalogue-preview'),ctx.state,preview);
  const toggle=e.target.closest('[data-flow-toggle]');
  if(toggle){
    flowFiltersOpen=!flowFiltersOpen;
    toggle.setAttribute('aria-expanded',String(flowFiltersOpen));
    return;
  }
  const g = e.target.closest('[data-group]');
  if (g) {
    const i = Number(g.dataset.group);
    groupState[i] = !groupState[i];
    g.setAttribute('aria-expanded', groupState[i]);
    g.lastElementChild.textContent = groupState[i] ? '⌄' : '›';
    $('#group-' + i).hidden = !groupState[i];
    return
  }
  const b = e.target.closest('[data-do]');
  if (!b) return;
  b.disabled = true;
  try {
    await perform(b.dataset.do, b.dataset.id)
  } catch (x) {
    notify(x.message)
  } finally {
    b.disabled = false
  }
});
document.addEventListener('change', async e => {
  if(e.target.form?.id==='flow-filters' && e.target.type!=='search'){
    e.target.form.requestSubmit();
    return;
  }
  if (e.target.dataset.assignment) {
    const {assignment,saved} = e.target.dataset;
    if (e.target.checked === (saved === '1')) matrixDraft.delete(assignment);
    else matrixDraft.set(assignment,e.target.checked);
    updateMatrixPreview(ctx.state,matrixDraft,e.target);
    return;
  }
  const n = e.target.name;
  const {
    q
  } = current();
  if(e.target.hasAttribute('data-screen-filter')){
    const field=e.target.dataset.screenFilter;
    if(e.target.value)q.set(field,e.target.value);else q.delete(field);
    if(['state','format','rayon'].includes(field))q.delete('id');
    const page=ctx.role==='relecteur-kit'?'bat':current().page;
    location.hash=route(page,Object.fromEntries(q));
    return;
  }
  if (n === 'taskfilter' || n === 'tasksupport') {
    q.set('jalons', '1');
    q.set(n === 'taskfilter' ? 'etat' : 'support', e.target.value);
    location.hash = 'informations?' + q
  }
  if (n === 'batpage') {
    q.set('page', e.target.value);
    location.hash = 'production?' + q
  }
  if (n?.startsWith('flow-')) try {
    await save('flow', {
      id: n.slice(5),
      step: 'scope',
      v: e.target.value
    })
  } catch (x) {
    notify(x.message)
  }
});
document.addEventListener('toggle', e => {
  if (e.target.id === 'dates') {
    const {
      page,
      q
    } = current();
    if (page === 'informations') {
      if (e.target.open) q.set('jalons', '1');
      else q.delete('jalons');
      history.replaceState(null, '', route(page, Object.fromEntries(q)))
    }
  }
}, true);
document.addEventListener('submit', async e => {
  if (e.target.id === 'support-matrix-search') {
    e.preventDefault();
    const recherche = new FormData(e.target).get('recherche').trim();
    location.hash = route('supports',{...Object.fromEntries(current().q),recherche});
    return;
  }
  if (e.target.id === 'support-matrix') {
    e.preventDefault();
    if (matrixSaving || !matrixDraft.size) return;
    matrixSaving = true;
    const view = location.hash;
    const grid = $('.support-matrix-scroll');
    const left = grid?.scrollLeft || 0, top = grid?.scrollTop || 0;
    const enabled = e.target.querySelectorAll('input:enabled,button:enabled');
    enabled.forEach(control => { control.disabled = true; });
    try {
      await save('supportAssignments',{changes:assignmentChanges(matrixDraft)},false);
      matrixDraft.clear();
      notify('Affectations enregistrées.');
    } catch (error) {
      // Never replay another editor's superseded checkbox changes silently.
      if(error.status===409)matrixDraft.clear();
      notify(error.status===409?'Dossier modifié ailleurs. Matrice actualisée, vérifiez les coches avant de recommencer.':error.message);
    } finally {
      matrixSaving = false;
      render();
      if (location.hash === view) $('.support-matrix-scroll')?.scrollTo(left,top);
    }
    return;
  }
  if(e.target.id==='flow-filters'){
    e.preventDefault();
    location.hash=route('flux',{tri:current().q.get('tri'),...Object.fromEntries(new FormData(e.target))});
    return;
  }
  if(['kit-response','kit-filter','pilot-date'].includes(e.target.id)){
    e.preventDefault();const form=e.target, data=Object.fromEntries(new FormData(form));
    if(form.id==='kit-response'){
      const button=e.submitter;if(button)button.disabled=true;
      try{await save('reply',shopPayload(form,true,ctx.state));notify('Participation enregistrée.');}catch(err){notify(err.message);}finally{if(button)button.disabled=false;}
    }else if(form.id==='kit-filter'){location.hash=route('production',{vue:'kit',...data});}
    else{location.hash=route('flux',{...Object.fromEntries(current().q),...data});}
    return;
  }
  if (!['support', 'product'].includes(e.target.id)) return;
  e.preventDefault();
  const d = new FormData(e.target),
    id = e.target.dataset.id,
    s = ctx.state;
  if (e.target.id === 'support') {
    try {
      const {q} = current();
      const format = d.get('format');
      const typology = d.get('typology');
      await save('support', {
        id,
        step: 'setup',
        scope: d.get('scope'),
        format,
        typology,
        note: d.get('note')
      });
      if (q.has('typologie') || q.has('format')) location.hash = route('supports',{
        id, typologie:q.has('typologie') ? typology : '', format:q.has('format') ? format.trim() : ''
      });
      notify('Dispositif enregistré.')
    } catch (x) {
      notify(x.message)
    }
    return
  }
  const data = {
      ...Object.fromEntries(d),
      id,
      versions: d.getAll('versions'),
      price: d.get('price') === '' ? null : Number(d.get('price'))
    },
    p = s.products.find(x => x.id === id),
    removed = p.versions.filter(v => !data.versions.includes(v));
  if (!data.versions.length) return notify('Sélectionnez au moins une version.');
  const apply = async () => {
    await save('product', data);
    operationSheet.finish();
    notify('Fiche produit enregistrée.')
  };
  if (removed.length) return modal('Impact sur les versions', '<p>Versions retirées · ' + esc(removed.join(', ')) + '</p><p>Participants concernés · ' + esc(s
      .stores.filter(t => t.targeted!==false && removed.includes(s.replies[t.id]?.v || t.assigned)).length) + '</p><p>Supports à revoir · ' +
    esc(s.supports.filter(y => y.products.includes(id) && impactedVersions(p, data).some(v => inScope(y, v))).map(y => productionSupportName(s,y)+(pageFor(y,p)?' · page '+pageFor(y,p):' · à placer')).join(', ') || 'aucun') + '</p>', apply,
    'Confirmer la modification');
  try {
    await apply()
  } catch (x) {
    notify(x.message)
  }
});
window.studioPending = v => {
  pending = v
};
window.studioWizardSize = h => {
  const f = $('.wizard');
  if (f) f.style.height = Math.max(520, h + 10) + 'px'
};
window.studioWizard = () => {
  const {
    page,
    q
  } = current(), s = ctx.state, shop = ctx.role === 'magasin', products = s.products.map(x => ({
    ...x,
    vs: x.versions
  })), stores = participantsOf(s);
  const toIndex = map => Object.fromEntries(products.flatMap((p, i) => map && Object.hasOwn(map, p.id) ? [
    [i, map[p.id]]
  ] : []));
  const toIds = map => Object.fromEntries(products.flatMap((p, i) => map && Object.hasOwn(map, i) ? [
    [p.id, map[i]]
  ] : []));
  const replies = stores.map(t => {
    const r = structuredClone(s.replies[t.id] || blank(t.assigned));
    return {
      ...r,
      picks: toIndex(r.picks),
      prices: toIndex(r.prices)
    }
  });
  const data = {
    ...structuredClone(s.config),
    replies,
    rules: stores.map(t => t.rule),
    assigned: stores.map(t => t.assigned),
    eligibility: products.map(p => Object.fromEntries(s.config.versions.map(v => [v.id, p.versions.includes(v.id)])))
  };
  return {
    pimLink:v=>location.pathname+location.search+route("produits",{v}),
    consultVersion: shop ? v => save('consultVersion',{v},false) : null,
    shop, canConfigure:!shop && page==='configurer', axes, matches, targetPlan, network: shop ? [] : s.stores, groups:s.targetGroups || [], legacy:!!s.legacyAssignments,
    confirmed:shop ? [] : stores.filter(t=>s.replies[t.id]?.confirmed).map(t=>t.id),
    applyGroups: async groups=>{await save('targeting',{groups}); notify('Proposition appliquée aux groupes de magasins.');},
    mode: page === 'configurer' && !shop ? 'admin' : 'shop',
    tab: page === 'configurer' && !shop ? 'rules' : 'entry',
    store: Math.max(0, stores.findIndex(t => t.id === q.get('id'))),
    stores,
    products,
    data,
    title: s.op.title,
    command(mode, i, d) {
      if (mode === 'shop') {
        const r = d.replies[i];
        return {
          action: 'reply',
          payload: {
            store: stores[i].id,
            confirm: r.confirmed,
            reply: {
              ...r,
              picks: toIds(r.picks),
              prices: toIds(r.prices)
            }
          }
        }
      }
      const {
        replies,
        rules,
        assigned,
        eligibility,
        ...config
      } = d;
      return {
        action: 'config',
        payload: {
          config,
          ...(Array.isArray(s.targetGroups) ? {} : {
            rules: Object.fromEntries(stores.map((x, i) => [x.id, rules[i]])),
            assign: Object.fromEntries(stores.map((x, i) => [x.id, assigned[i]]))
          }),
          eligibility: Object.fromEntries(products.map((x, i) => [x.id, Object.keys(eligibility[i]).filter(k => eligibility[i][k])]))
        }
      }
    },
    save: req => save(req.action, req.payload, false)
  };
};
window.addEventListener('beforeunload', e => {
  if (pending || matrixDraft.size) {
    e.preventDefault();
    e.returnValue = ''
  }
});
window.addEventListener('hashchange', event => {
  if (!ctx) return;
  render();
  const {page,q} = current();
  if (page !== 'production' || !q.has('atelier')) return;
  const previous = new URLSearchParams(new URL(event.oldURL).hash.split('?')[1]);
  if (['id','atelier'].some(key => previous.get(key)!==q.get(key))) window.scrollTo({top:0,behavior:'instant'});
});
let checkingReview=false;
async function updateReview(){
  const active=editor.current();
  if(!active||active.mode!=='bat'||document.hidden||!editor.canRefresh()||checkingReview)return;
  checkingReview=true;
  try{
    const info=await api('/revision');
    if(info.revision>ctx.revision){
      const fresh=await api('/read');
      if(editor.canRefresh() && fresh.revision>ctx.revision){ctx=fresh;editor.redraw();dossierHeader();}
    }
  }catch{}finally{checkingReview=false;}
}
setInterval(updateReview,6000);
document.addEventListener('visibilitychange', async () => {
  if(editor.current()){await updateReview();return;}
  if (ctx && !document.hidden && !pending && !matrixDraft.size && !$('#modal').open && !['participation', 'configurer', 'produits'].includes(current().page)) try {
    const fresh = await api('/read');
    if (fresh.revision > ctx.revision) {
      ctx = fresh;
      render()
    }
  } catch {}
});

function login() {
  const main = $('#main');
  main.innerHTML =
    '<section class="sheet" style="max-width:520px;margin:50px auto"><h1>Ouvrir le dossier partagé</h1><p>Utilisez votre code Responsable Studio pour retrouver les données de cette opération.</p><form id="login">' +
    (readStore('bos-code') ? '' : field('code', 'Code Responsable', '', 'password', 'required autocomplete="off"')) + '<div class="actions">' + submit(readStore(
      'bos-code') ? 'Utiliser mon accès Studio' : 'Ouvrir le dossier') + link('./', 'Essayer Brico-déco', 'quiet') +
    '</div><p role="alert" class="issue"></p></form></section>';
  $('#login').onsubmit = async e => {
    e.preventDefault();
    const b = e.submitter;
    b.disabled = true;
    try {
      const supplied=new FormData(e.target).get('code')?.trim();
      if(supplied)await start(supplied,await StudioDirectory.checkAccess(supplied));
      else await start(readStore('bos-code'));
    } catch (x) {
      if (!$('#login input[name=code]')) e.target.insertAdjacentHTML('afterbegin', field('code', 'Code Responsable', '', 'password',
        'required autocomplete="off"'));
      $('#login .issue').textContent = x.message
    } finally {
      b.disabled = false
    }
  }
}
function showDossierAccess(){
  const {code,role}=StudioHeader.getAccess();
  StudioHeader.openAccess(code?StudioHeader.roleLabel(role):null,async supplied=>{
    const access=await StudioDirectory.checkAccess(supplied);
    if(shared&&access.role!=='responsable')throw Object.assign(Error('Ce dossier partagé requiert un accès Responsable Studio.'),{status:403});
    return async()=>{
      if(shared)await start(supplied,access);
      else {StudioHeader.rememberAccess(supplied,access);dossierHeader();}
      notify('Accès activé · '+StudioHeader.roleLabel(access.role));
    };
  });
}
async function start(code,access) {
  const previous=key;
  key = access?newKey():key||newKey();
  try{
    await api('/session',{
      operation:opId,
      ...(archive?{archive:true}:{}),
      ...(pilotRequest?{scenario:'production'}:{}),
      ...(code?{code}:{})
    });
    ctx=await api('/read');
  }catch(error){key=previous;throw error;}
  if(access)StudioHeader.rememberAccess(code,access);
  writeStore(sessionKey,key);
  ready();
}

function ready() {
  render();
  $('#open-ai').disabled = ['relecteur','relecteur-kit'].includes(ctx.role);
  if (!$('#open-ai').disabled && params.get('assistant') === '1') chat.open()
}
async function init() {
  try {
    $('#open-ai').disabled = true;
    dossierHeader();
    if(!opId){
      const raw=location.hash.slice(1),page=raw.split('?')[0];
      location.replace(operationDirectory(Object.hasOwn(names,page)?raw:'informations').href);
      return;
    }
    const invite = location.hash.match(/^#acces=([a-f0-9]{64})$/);
    if ((slot || reviewerSlot || kitSlot) && invite) {
      key = invite[1];
      writeStore(sessionKey, key);
      history.replaceState(null, '', location.pathname + location.search + (kitSlot?'#bat':reviewerSlot?route('production',{id:reviewerSlot,atelier:'bat',page:1}):'#participation'))
    }
    key = readStore(sessionKey) || '';
    if (key) {
      try {
        ctx = await api('/read');
        ready();
        return
      } catch (e) {
        if (e.status !== 401) throw e;
        key = '';
      }
    }
    if (reviewerSlot || kitSlot) throw Error('Lien de relecture incomplet ou expiré. Demandez un nouveau lien.');
    if (slot) throw Error('Ce lien magasin a expiré. Demandez un nouvel accès depuis Participants.');
    if (shared) {
      if (params.get('arrivee')==='creation' && readStore('bos-code')) {
        const url=new URL(location.href);
        url.searchParams.delete('arrivee');
        history.replaceState(null,'',url);
        try {await start(readStore('bos-code')); return;}
        catch (error) {login(); $('#login .issue').textContent=error.message; return;}
      }
      return login();
    }
    await start();
  } catch (e) {
    $('#main').innerHTML = '<section class="sheet"><h2>Ouverture du dossier</h2><p role="alert">' + esc(e.message) + '</p>' + btn('retry', 'Réessayer') +
      '</section>'
  }
}
window.addEventListener('storage',event=>{
  if(slot||reviewerSlot||kitSlot)return;
  if(shared&&event.key===sessionKey&&event.oldValue===key&&!event.newValue){location.assign('../#accueil');return;}
  if(event.key==='bos-code'||event.key==='bos-role'||event.key==='bos-nom')dossierHeader();
});
init();
