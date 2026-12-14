import {kitColumns} from '../server/kit.mjs?v=20261214.1';
import {mutate,supportAllowsProduct} from '../server/model.mjs?v=20261214.1';
import {posterOffers} from '../server/edition.mjs?v=20261214.1';
import {productionSupportName} from '../server/catalogue.mjs?v=20261129.9';
import {matrixTypologies,promoTypology,supportTypology} from '../server/support-typologies.mjs?v=20261214.3';
import {promoColumns} from '../server/promo-flows.mjs?v=20261129.9';
import {btn,card,esc,link,route,supportTypeFilters,viewFilter} from './views.mjs?v=20261214.3';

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
      if(pending.has(id))kind='unplaced';
      else if(x.review || x.needsNewProof || x.syncConflict || x.state==='En corrections')kind='check';
      else if(x.state==='En revue')kind='review';
      else if(x.state==='Validé' || x.state==='Remis')kind='approved';
      else kind='assigned';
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
  return '<details class="mx-impact"'+(open?' open':'')+'><summary>Voir les changements, tous filtres confondus</summary>'+
    '<div class="mx-impact-body"><div class="mx-impact-list">'+rows.map(r=>
      '<div><span class="mx-flag mx-'+r.kind+'">'+(r.indirect?'Retrait lié':r.change)+'</span><span><strong>'+esc(r.name)+'</strong> · '+esc(r.title)+'</span><span>'+esc(r.action)+'</span></div>'
    ).join('')+'</div>'+btn('export-matrix','Exporter les changements en CSV')+'</div></details>';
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
      .sort((a,b)=>a[1].localeCompare(b[1],'fr')),preferred,'Ordre par typologie') : '')+'</div>'+
    (typology===promoTypology?'<p class="sub">Sélection des produits par destination. Les exports appliquent aussi la version commerciale. '+
      link('#flux','Ouvrir Mes flux','quiet')+'</p>':'');
  const info=columns.map(x=>columnInfo(s,x));
  const impact=impactRows(s,draft);
  const summary=totals(allColumns,impact);
  const indirect=new Set(impact.rows.filter(r=>r.indirect).map(r=>keyOf(r.support,r.product)));
  const cells = products.map(product => '<tr><th scope="row"><strong>'+esc(product.name)+'</strong><small>'+esc(product.ref || product.id)+
    ' · <span data-mx-total="'+esc(product.id)+'" title="Toutes les affectations, même hors filtre">'+summary(product.id)+'</span></small></th>'+
    columns.map((support,i) => {
      const key = keyOf(support.id,product.id);
      const {present,kind,reason}=info[i](product);
      const checked = draft.get(key) ?? present;
      const disabled = s.op.closed || reason || saving;
      const label = product.name+' · '+productionSupportName(s,support)+(reason?' · '+reason:'');
      const flag=indirect.has(key)?'linked':checked===present?kind:checked?'added':'removed';
      return '<td class="'+(support.id===preferred?'focused ':'')+(flag!==kind?'mx-edited':'')+'"'+(reason?' title="'+esc(reason)+'"':'')+'>'+
        '<label><input type="checkbox" data-assignment="'+esc(key)+'" data-saved="'+Number(present)+'" data-flag="'+(kind||'')+'" aria-label="'+esc(label)+'" aria-description="'+(flags[flag]||'Absent')+'"'+
        (checked ? ' checked' : '')+(disabled ? ' disabled' : '')+'>'+badge(flag)+'</label></td>';
    }).join('')+'</tr>').join('');
  const table = columns.length ? '<div class="support-matrix-scroll" role="region" aria-label="Matrice produits et supports" tabindex="0"><table style="--support-count:'+columns.length+'"><thead><tr>'+
    '<th scope="col">Produit</th>'+columns.map(support => '<th scope="col"'+(support.id === preferred?' class="focused"':'')+'>'+
      esc(productionSupportName(s,support))+'<small>'+esc(support.configured===false?'À configurer':matrixTypologies[supportTypology(support)])+'</small>'+
      (support.kitFormat?'<small>Kit pilote</small>':isSync(support)?'<small>Lié à la page '+esc(support.posterSource.page)+'</small>':support.posterSource?'<small>Copie indépendante</small>':'')+'</th>').join('')+
    '</tr></thead><tbody>'+cells+'</tbody></table></div>' : '<p class="sub">Aucun support dans cette typologie.</p>';
  const legend='<div class="mx-guide"><span>Une coche prévoit la présence du produit sur ce support.</span>'+
    '<details><summary>Légende</summary><div>'+
    [['assigned','Présence demandée'],['unplaced','Emplacement requis avant le BAT'],['review','Épreuve à relire'],
      ['approved','BAT validé'],['check','Contrôle à reprendre'],['stale','Ancienne épreuve ou visuel lié à revoir']].map(([key,title])=>
        '<span>'+badge(key)+title+'</span>').join('')+'</div></details></div>';
  const actions = s.op.closed ? '' : '<div class="support-matrix-actions"><span role="status" id="support-matrix-status">'+
    impactSummary(impact,draft)+'</span>'+btn('cancel-matrix','Annuler')+'<button type="submit" class="primary"'+
    (draft.size && !impact.error && !saving?'':' disabled')+'>Enregistrer les affectations</button></div>'+
    '<div id="matrix-impact">'+impactDetails(impact)+'</div>';
  return card('Affectation des produits',toolbars+
    '<form id="support-matrix">'+legend+table+(!products.length?'<p class="sub" role="status">Aucun produit pour ces critères.</p>':'')+actions+'</form>',
    link(route('supports',{typologie:typology===promoTypology?'':typology}),'← Supports à préparer','quiet'));
}

export function updateMatrixPreview(s,draft,input) {
  const form=input.form;
  const impact=impactRows(s,draft);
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
  const inputs=indirect.size||form.querySelector('.mx-linked')?form.querySelectorAll('input[data-assignment]'):[input];
  for(const field of inputs) {
    const {flag,assignment}=field.dataset;
    const next=indirect.has(assignment)?'linked':draft.has(assignment)?field.checked?'added':'removed':flag;
    if(field.getAttribute('aria-description')===(flags[next]||'Absent'))continue;
    field.setAttribute('aria-description',flags[next]||'Absent');
    field.closest('td').classList.toggle('mx-edited',next!==flag);
    field.parentElement.querySelector('.mx-flag')?.remove();
    field.insertAdjacentHTML('afterend',badge(next));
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
