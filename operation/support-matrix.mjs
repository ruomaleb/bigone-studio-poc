import {kitColumns} from '../server/kit.mjs?v=20261214.1';
import {mutate,supportAllowsProduct} from '../server/model.mjs?v=20261214.1';
import {photo,posterOffers} from '../server/edition.mjs?v=20261214.1';
import {productionSupportName} from '../server/catalogue.mjs?v=20261129.9';
import {matrixTypologies,promoTypology,supportTypology} from '../server/support-typologies.mjs?v=20261214.3';
import {promoColumns} from '../server/promo-flows.mjs?v=20261129.9';
import {btn,card,esc,link,route,supportTypeFilters,viewFilter} from './views.mjs?v=20261214.4';

const normalize = value => value.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu,'');
const keyOf = (support,product) => JSON.stringify([support,product]);
const isSync = support => support.posterSource?.mode==='sync';
const isFlow = support => support.typology===promoTypology;
const count = (n,word) => n+' '+word+(n>1?'s':'');
const flags = {
  assigned:'Affecté', unplaced:'À placer', review:'En relecture', approved:'Validé',
  stale:'Obsolète', check:'À revoir', version:'Hors version', offpage:'Hors page',
  added:'Ajout', removed:'Retrait', linked:'Retrait lié'
};
const badge = kind => kind ? '<span class="mx-flag mx-'+kind+'">'+flags[kind]+'</span>' : '';

// Le statut de production vaut pour toute la colonne. Les cellules signalent
// uniquement les exceptions et les changements à confirmer.
function productionStage(x) {
  if(x.review || x.needsNewProof || x.syncConflict || x.state==='En corrections')return 'check';
  if(x.state==='En revue')return 'review';
  if(x.state==='Validé' || x.state==='Remis')return 'approved';
  return '';
}
const cellFlag = kind => ['assigned','approved','review','check'].includes(kind)?'':badge(kind);

// La coche décrit l’affectation voulue. L’état voisin décrit la production existante.
function columnInfo(s,x) {
  const parent=isSync(x) && s.supports.find(t=>t.id===x.posterSource.id);
  const sourceIds=isSync(x) && new Set(parent ? posterOffers(s,parent,x.posterSource.page).map(b=>b.id) : []);
  const previous=x.history?.findLast(h=>Array.isArray(h.products)&&!h.original&&['Validé','En revue','En corrections','Remis'].includes(h.decision)) || x.reviewBaseline;
  const outdated=new Set(x.obsoleteProducts || []);
  for(const image of x.imageBlocks || [])if(image.productId)outdated.add(image.productId);
  if(x.review) for(const p of previous?.products || []) outdated.add(p.id);
  const saved=new Set(x.products), pending=new Set(x.unplaced);
  return product => {
    const id=product.id, present=saved.has(id);
    if(x.kitFormat && s.kit.product!==id)return {present:false,reason:'Ce format de kit est réservé à sa référence pilote.',kind:''};
    const unavailable=!present && (!supportAllowsProduct(x,product) ? 'version' : sourceIds && !sourceIds.has(id) ? 'offpage' : '');
    let kind=unavailable;
    if(!present && outdated.has(id))kind='stale';
    if(present) {
      kind=pending.has(id)?'unplaced':productionStage(x)||'assigned';
    }
    const reason=unavailable==='version'?'Hors version commerciale':unavailable==='offpage'?
      'Ajout impossible hors de la page source '+x.posterSource.page+'.'+(x.posterSource.products?.includes(id)?' Le produit reviendra avec son placement sur cette page.':''):'';
    return {present,kind,reason};
  };
}

function impactRows(s,draft) {
  const rows=[];
  if(!draft.size)return {rows};
  const supports=new Map([...s.supports,...kitColumns(s),...promoColumns(s)].map(x=>[x.id,x]));
  const products=new Map(s.products.map(p=>[p.id,p]));
  const changes=assignmentChanges(draft);
  // Seul le mode synchronisé peut modifier une colonne qui n’a pas été cochée.
  // Réutiliser les règles du serveur sur une copie évite une seconde logique de propagation.
  let preview;
  if(s.supports.some(isSync)) {
    try {
      preview=structuredClone(s);
      mutate(preview,'supportAssignments',{changes},null);
    } catch (error) {
      return {rows,error:error.message};
    }
  }
  for(const x of supports.values()) {
    const direct=changes.find(c=>c.id===x.id);
    const target=preview?.supports.find(y=>y.id===x.id);
    if(!direct && !isSync(x))continue;
    const before=new Set(x.products);
    const after=new Set(target?.products ?? x.products);
    if(!target) {
      for(const id of direct.add)after.add(id);
      for(const id of direct.remove)after.delete(id);
    }
    for(const id of new Set([...before,...after])) {
      if(before.has(id)===after.has(id))continue;
      const checked=after.has(id), product=products.get(id);
      const indirect=!draft.has(keyOf(x.id,id));
      const needsPlacement=checked && (target ? target.unplaced?.includes(id) : x.pages>1);
      let action=['Validé','Remis','En revue'].includes(x.state)?'Revoir le BAT':'Adapter la composition';
      if(isFlow(x))action=x.configured===false?'Configurer la destination':'Contrôler le flux par version';
      else if(x.kitFormat)action=checked?'Régénérer et valider ce format':'Retirer ce format des remises actives';
      else if(target?.syncConflict)action=target.syncConflict;
      else if(!checked && x.imageBlocks?.some(b=>b.productId===id))action='Retirer aussi le visuel lié avant le BAT';
      else if(!after.size)action='Revoir le support sans produit';
      else if(needsPlacement)action='Placer le produit avant le BAT';
      rows.push({support:x.id,product:id,ref:product?.ref||id,name:product?.name||id,
        title:productionSupportName(s,x),flow:isFlow(x),indirect,action,
        change:checked?'Ajout':'Retrait',kind:indirect?'linked':checked?'added':'removed'});
    }
  }
  return {rows};
}

// Totaux de toute l'opération, y compris les colonnes masquées et les retraits liés.
function totals(columns,impact) {
  const result=new Map();
  const add=(id,flow,delta)=>{
    if(!result.has(id))result.set(id,[0,0]);
    result.get(id)[Number(flow)]+=delta;
  };
  for(const column of columns)for(const id of column.products)add(id,isFlow(column),1);
  for(const item of impact.rows)add(item.product,item.flow,item.change==='Ajout'?1:-1);
  return id=>{
    const [arts,flows]=result.get(id)||[0,0];
    return count(arts,'support')+' · '+flows+' flux';
  };
}

function impactSummary({rows,error},draft) {
  if(error)return '<span class="mx-error" role="alert">'+esc(error)+'</span>';
  if(!draft.size)return '';
  const arts=new Set(rows.filter(r=>!r.flow).map(r=>r.support)).size;
  const flows=new Set(rows.filter(r=>r.flow).map(r=>r.support)).size;
  const links=rows.filter(r=>r.indirect).length;
  return count(draft.size,'modification')+' à enregistrer · '+
    [arts&&count(arts,'support'),flows&&flows+' flux',links&&links+' par synchronisation'].filter(Boolean).join(' · ');
}

function impactDetails({rows},open=false) {
  if(!rows.length)return '';
  return '<details class="mx-impact"'+(open?' open':'')+'><summary>Voir les changements</summary>'+
    '<div class="mx-impact-body"><strong>Tous les changements, même hors filtre</strong><div class="mx-impact-list">'+rows.map(r=>
      '<div><span class="mx-flag mx-'+r.kind+'">'+(r.indirect?'Retrait lié':r.change)+'</span><span><strong>'+esc(r.name)+'</strong> · '+esc(r.title)+'</span><span>'+esc(r.action)+'</span></div>'
    ).join('')+'</div>'+btn('export-matrix','Exporter les changements en CSV')+'</div></details>';
}

function productHeading(s,product,summary) {
  const visual=photo(s,product);
  const image=/^\.\.\/assets\/[\w/.-]+$|^https:\/\/[^\s]+$/i.test(visual)
    ? '<img loading="lazy" decoding="async" src="'+esc(visual)+'" alt="" width="34" height="34">' : '';
  return '<th scope="row"><div class="mx-product">'+image+'<div><strong>'+esc(product.name)+'</strong><small>'+
    esc(product.ref||product.id)+' · <span data-mx-total="'+esc(product.id)+'" title="Toutes les affectations, même hors filtre">'+
    summary(product.id)+'</span></small></div></div></th>';
}

function columnHeading(s,support,preferred) {
  const kind=supportTypology(support);
  const source=support.kitFormat?'Kit pilote':isSync(support)?'Lié à la page '+support.posterSource.page:
    support.posterSource?'Copie indépendante':'';
  return '<th scope="col"'+(support.id===preferred?' class="focused"':'')+'>'+
    esc(productionSupportName(s,support))+'<small>'+esc(support.configured===false?'À configurer':matrixTypologies[kind])+'</small>'+
    (source?'<small>'+esc(source)+'</small>':'')+(isFlow(support)?'':badge(productionStage(support)))+'</th>';
}

function matrixPager() {
  const move=(step,label)=>'<button type="button" data-mx-step="'+step+'" aria-label="'+label+'" title="'+label+'" aria-controls="mx-grid">'+
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">'+
    '<path d="'+(step===1?'M6 3l5 5-5 5':'M10 3L5 8l5 5')+'"/></svg></button>';
  return '<div class="mx-pager" hidden>'+move(-1,'Colonnes précédentes')+
    '<span data-mx-range></span>'+move(1,'Colonnes suivantes')+'</div>';
}

// Une affiche synchronisée conserve le suivi de la référence absente.
// La décocher explicitement demande de mettre fin à ce suivi.
function showLinkedRemoval(input,linked) {
  input.indeterminate=linked;
  if(linked)input.parentElement.title='Retrait temporaire sur cette affiche. Décochez pour arrêter le suivi du produit.';
  else input.parentElement.removeAttribute('title');
}

// Garder le défilement natif au clavier et au toucher. Les boutons avancent
// d’un écran entier, en excluant la colonne fixe des produits.
export function mountSupportMatrix() {
  const grid=document.getElementById('mx-grid');
  if(!grid)return;
  for(const flag of grid.querySelectorAll('td .mx-linked'))showLinkedRemoval(flag.previousElementSibling,true);
  const pager=document.querySelector('.mx-pager');
  const range=pager.querySelector('[data-mx-range]');
  const [back,next]=pager.querySelectorAll('button');
  const [first,...columns]=grid.querySelectorAll('thead th');
  const total=columns.length;
  let step=0;
  function refresh(){
    const available=grid.clientWidth-first.offsetWidth;
    const width=columns[0].getBoundingClientRect().width;
    if(!width||available<1)return;
    const start=Math.max(0,Math.round(grid.scrollLeft/width));
    const end=Math.min(total,Math.round((grid.scrollLeft+available)/width));
    step=width*Math.max(1,Math.floor((available+1)/width));
    pager.hidden=grid.scrollWidth<=grid.clientWidth+1;
    back.disabled=grid.scrollLeft<=1;
    next.disabled=grid.scrollLeft+grid.clientWidth>=grid.scrollWidth-1;
    range.textContent=(end===start+1?end:(start+1)+'–'+end)+' / '+total;
  }
  // Répartir la largeur restante entre des colonnes entières, même sur téléphone.
  function resize(){
    const available=grid.clientWidth-first.offsetWidth;
    const minimum=parseFloat(getComputedStyle(grid).getPropertyValue('--mx-support'));
    if(available>0 && minimum>0){
      const count=Math.max(1,Math.floor(available/minimum));
      grid.style.setProperty('--mx-width',(available/count)+'px');
    }
    refresh();
  }
  pager.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(button)grid.scrollLeft+=Number(button.dataset.mxStep)*step;
  });
  grid.addEventListener('scroll',refresh,{passive:true});
  if(typeof ResizeObserver!=='undefined'){
    const observer=new ResizeObserver(()=>grid.isConnected?resize():observer.disconnect());
    observer.observe(grid);
  }
  resize();
}

export function supportMatrix(s,q,draft,saving) {
  const filters = {vue:'matrice',recherche:q.get('recherche'),rayon:q.get('rayon')};
  const typology = Object.hasOwn(matrixTypologies,q.get('typologie')) ? q.get('typologie') : '';
  const preferred = q.get('support');
  const allColumns = [...s.supports,...kitColumns(s),...promoColumns(s)];
  const ranks = Object.keys(matrixTypologies);
  const columns = allColumns
    .filter(support => !typology || supportTypology(support) === typology)
    .sort((a,b) => Number(b.id === preferred) - Number(a.id === preferred) ||
      ranks.indexOf(supportTypology(a)) - ranks.indexOf(supportTypology(b)));
  const term = normalize((filters.recherche || '').trim());
  const rayon = p => p.rayon || 'À renseigner';
  const products = s.products.filter(product => (!filters.rayon || rayon(product) === filters.rayon) &&
    normalize([product.name,product.ref,product.id].filter(Boolean).join(' ')).includes(term));
  const toolbars = supportTypeFilters(allColumns,typology,{params:filters,typologies:matrixTypologies}) +
    '<div class="filters support-matrix-filters"><form id="support-matrix-search"><label class="field">Rechercher un produit'+
    '<input name="recherche" type="search" maxlength="120" value="'+esc(filters.recherche || '')+'" placeholder="Nom ou référence"></label>'+
    '<button class="act">Rechercher</button></form>'+
    viewFilter('rayon','Rayon',[...new Set(s.products.map(rayon))].sort(),filters.rayon,'Tous les rayons')+
    (columns.length>1 ? viewFilter('support','Première colonne',columns.map(x=>[x.id,productionSupportName(s,x)])
      .sort((a,b)=>a[1].localeCompare(b[1],'fr')),preferred,'Par type') : '')+
    (filters.rayon||filters.recherche||preferred?link(route('supports',{vue:'matrice',typologie:typology}),'Réinitialiser','quiet'):'')+'</div>';
  const info=columns.map(x=>columnInfo(s,x));
  const impact=impactRows(s,draft);
  const summary=totals(allColumns,impact);
  const indirect=new Set(impact.rows.filter(r=>r.indirect).map(r=>keyOf(r.support,r.product)));
  const cells = products.map(product => '<tr>'+productHeading(s,product,summary)+
    columns.map((support,i) => {
      const key = keyOf(support.id,product.id);
      const {present,kind,reason}=info[i](product);
      const checked = draft.get(key) ?? present;
      const disabled = s.op.closed || reason || saving;
      const label = product.name+' · '+productionSupportName(s,support)+(reason?' · '+reason:'');
      const flag=indirect.has(key)?'linked':checked===present?kind:checked?'added':'removed';
      return '<td class="'+(support.id===preferred?'focused ':'')+(flag!==kind?'mx-edited':'')+'"'+(reason?' title="'+esc(reason)+'"':'')+'>'+
        '<label><input type="checkbox" data-assignment="'+esc(key)+'" data-saved="'+Number(present)+'" data-flag="'+(kind||'')+'" aria-label="'+esc(label)+'" aria-description="'+(flags[flag]||'Absent')+'"'+
        (checked ? ' checked' : '')+(disabled ? ' disabled' : '')+'>'+cellFlag(flag)+'</label></td>';
    }).join('')+'</tr>').join('');
  const table = columns.length ? '<div id="mx-grid" class="support-matrix-scroll" role="region" aria-label="Matrice produits et supports" tabindex="0"><table style="--support-count:'+columns.length+'"><thead><tr>'+
    '<th scope="col">'+count(products.length,'produit')+'</th>'+columns.map(support=>columnHeading(s,support,preferred)).join('')+
    '</tr></thead><tbody>'+cells+'</tbody></table></div>' : '<p class="sub">Aucun support dans cette typologie.</p>';
  const legend='<div class="mx-guide">'+(typology===promoTypology?link('#flux','Ouvrir Mes flux','quiet'):'')+
    '<details><summary>Légende</summary><div class="mx-legend"><p>Une coche indique la présence du produit. Le placement se règle dans la composition. Les flux tiennent aussi compte de la version commerciale.</p>'+
    [['unplaced','Emplacement requis avant le BAT'],['review','Épreuve à relire'],
      ['approved','BAT validé'],['check','Contrôle à reprendre'],['stale','Épreuve ou visuel lié à revoir'],
      ['linked','Retrait temporaire sur cette affiche. Décochez pour arrêter le suivi du produit.']].map(([key,title])=>
        '<span>'+badge(key)+title+'</span>').join('')+'</div></details>'+matrixPager()+'</div>';
  const actions = s.op.closed ? '' : '<div class="support-matrix-actions"'+(draft.size?'':' hidden')+'>'+
    '<span role="status" id="support-matrix-status">'+impactSummary(impact,draft)+'</span>'+
    '<div id="matrix-impact">'+impactDetails(impact)+'</div>'+btn('cancel-matrix','Annuler')+'<button type="submit" class="primary"'+
    (draft.size && !impact.error && !saving?'':' disabled')+'>Enregistrer les affectations</button></div>';
  const back=link(route('supports',{typologie:typology===promoTypology?'':typology}),'← Supports à préparer','quiet');
  return card('Affectation des produits',toolbars+
    '<form id="support-matrix">'+legend+table+(!products.length?'<p class="sub" role="status">Aucun produit pour ces critères.</p>':'')+actions+'</form>',back);
}

export function updateMatrixPreview(s,draft,input) {
  const form=input.form;
  const impact=impactRows(s,draft);
  form.querySelector('.support-matrix-actions').hidden=!draft.size;
  form.querySelector('button[type=submit]').disabled=!draft.size||!!impact.error;
  form.querySelector('#support-matrix-status').innerHTML=impactSummary(impact,draft);
  const panel=form.querySelector('#matrix-impact');
  panel.innerHTML=impactDetails(impact,!!panel.querySelector('details[open]'));
  const summary=totals([...s.supports,...kitColumns(s),...promoColumns(s)],impact);
  for(const cell of form.querySelectorAll('[data-mx-total]')) {
    const next=summary(cell.dataset.mxTotal);
    if(cell.textContent!==next)cell.textContent=next;
  }
  const indirect=new Set(impact.rows.filter(r=>r.indirect).map(r=>keyOf(r.support,r.product)));
  // Maintenir le focus et la position de défilement, y compris au clavier.
  const inputs=indirect.size||form.querySelector('td .mx-linked')?form.querySelectorAll('input[data-assignment]'):[input];
  for(const field of inputs) {
    const {flag,assignment}=field.dataset;
    const linked=indirect.has(assignment);
    if(linked||field.parentElement.querySelector('.mx-linked'))showLinkedRemoval(field,linked);
    const next=linked?'linked':draft.has(assignment)?field.checked?'added':'removed':flag;
    if(field.getAttribute('aria-description')===(flags[next]||'Absent'))continue;
    field.setAttribute('aria-description',flags[next]||'Absent');
    field.closest('td').classList.toggle('mx-edited',next!==flag);
    field.parentElement.querySelector('.mx-flag')?.remove();
    field.insertAdjacentHTML('afterend',cellFlag(next));
  }
}

export function downloadMatrixChanges(s,draft) {
  const {rows}=impactRows(s,draft);
  if(!rows.length)return;
  const quote=value=>{
    const v=String(value);
    return '"'+(/^\s*[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"';
  };
  const lines=[['Opération','Référence','Produit','Support ou flux','Modification','Origine','Action à prévoir'],
    ...rows.map(r=>[s.op.title,r.ref,r.name,r.title,r.change,r.indirect?'Synchronisation':'Matrice',r.action])];
  const csv=lines.map(r=>r.map(quote).join(';')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;
  a.download='Studio-affectations.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

export function assignmentChanges(draft) {
  const supports = new Map();
  for (const [key,checked] of draft) {
    const [id,product] = JSON.parse(key);
    if (!supports.has(id)) supports.set(id,{id,add:[],remove:[]});
    supports.get(id)[checked?'add':'remove'].push(product);
  }
  return [...supports.values()];
}
