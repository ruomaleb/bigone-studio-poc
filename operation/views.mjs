import {compositionBlocker} from '../server/edition.mjs?v=20261214.1';
import {isSupportTypology, supportTypologies, supportTypology} from '../server/support-typologies.mjs?v=20261214.3';
import {flowLabel,promoProducts} from '../server/promo-flows.mjs?v=20261129.9';
import {kitDemand,kitOptions} from '../server/kit.mjs?v=20261214.1';
import {operationCatalogue,sourceCatalogue,productionSupportName} from '../server/catalogue.mjs?v=20261129.9';
import {isBricoDemo, missingBonialUnit, displayVersions, versionLabel, versionOptions} from '../server/brico.mjs?v=20261129.9';
import {participantsOf} from '../server/targeting.mjs';
import {
  pageFor,
  localVariantPrices,
  variantCurrent,
  reviewChanges,
  totals,
  eligible,
  flowAnomalies
} from '../server/model.mjs?v=20261214.1';
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
} [c]));
export const euros = v => v == null ? 'À renseigner' : Number(v).toLocaleString('fr-FR', {
  style: 'currency',
  currency: 'EUR'
});
export const tag = (s, c = '') => '<span class="tag ' + c + '">' + esc(s) + '</span>';
export const btn = (a, label, id = '', c = 'act') => '<button type="button" class="' + c + '" data-do="' + a + '" data-id="' + esc(id) + '">' + esc(label) +
  '</button>';
export function route(page, params = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  return '#' + page + (q.size ? '?' + q : '')
}
export const link = (to, label, c = 'act') => '<a href="' + esc(to) + '" class="' + c + '">' + esc(label) + '</a>';
export const card = (title, body, action = '', classes = '') => '<section class="sheet' + (classes ? ' ' + classes : '') + '"><div class="hrow sectionhead"><h2>' + esc(title) + '</h2>' + action + '</div>' + body +
  '</section>';
const row = (name, sub, action) => '<div class="rowline"><div><strong>' + esc(name) + '</strong><p>' + esc(sub) + '</p></div>' + action + '</div>';
export const table = (hs, rows) => '<div class="listwrap"><table><thead><tr>' + hs.map(x => '<th scope="col">' + esc(x) + '</th>').join('') +
  '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
const tr = (...values) => '<tr>' + values.map(x => '<td>' + x + '</td>').join('') + '</tr>';
export const field = (name, label, value, type = 'text', attrs = '') => '<label class="field">' + esc(label) + '<input type="' + type + '" name="' + esc(name) +
  '" value="' + esc(value) + '" ' + attrs + '></label>';
export const sel = (name, label, options, selected) => '<label class="field">' + esc(label) + '<select aria-label="' + esc(label) + '" name="' + name + '">' + options.map(([k, v]) =>
  '<option value="' + esc(k) + '" ' + (k === selected ? 'selected' : '') + '>' + esc(v) + '</option>').join('') + '</select></label>';
export const checks = (name, options, chosen) => options.map(([k, v]) => '<label class="pick"><input type="checkbox" name="' + esc(name) + '" value="' + esc(k) +
  '" ' + (chosen.includes(k) ? 'checked' : '') + '> ' + esc(v) + '</label>').join(' ');
export const submit = label => '<button type="submit" class="primary">' + esc(label) + '</button>';
const none = label => '<p class="sub">' + esc(label) + '</p>';
const quantity = (n, single, plural = single + 's') => quantities.format(n) + ' ' + (n > 1 ? plural : single);
const dateLabel = value => /^\d{4}-\d{2}-\d{2}$/.test(value) ?
  new Date(value + 'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric', month:'short', year:'numeric'}) : value;
const tools = html => html ? '<div class="dossier-tools">' + html + '</div>' : '';
const backTo = (href,label) => link(href,'← ' + label,'record-back');
const choice = (href,label,selected,count) =>
  '<a class="choice" href="' + esc(href) + '"' + (selected ? ' aria-current="page"' : '') + '>' + esc(label) +
  (count == null ? '' : ' <span' + (label === 'Tous' ? ' aria-hidden="true"' : '') + '>' + esc(count) + '</span>') + '</a>';

// Les en-têtes servent également de libellés lorsque les lignes se replient sur petit écran.
function recordTable(headings,data) {
  return '<div class="record-list">' + table(headings,data.map(cells =>
    '<tr>' + cells.map((value,i) => '<td' + (i && headings[i] ? ' data-label="' + esc(headings[i]) + '"' : '') + '>' + value + '</td>').join('') + '</tr>'
  )) + '</div>';
}
export const stateOf = (s, t) => s.replies[t.id]?.confirmed ? (s.replies[t.id].yn === 'yes' ? 'engage' : 'non') : t.status;
export const priorityNames = {star:'Star',top:'Top',standard:'Standard'};
export const statNames = {
  engage: 'Engagé',
  attente: 'En attente',
  non: 'Non participant'
};
export const filterStores = (s, f) => participantsOf(s).filter(t => f === 'engagements' ? s.replies[t.id]?.confirmed && s.replies[t.id].yn==='yes' : f === 'heritage' ? stateOf(s, t) === 'engage' && !s.replies[t.id]?.confirmed : f === 'confirmed' ? s
  .replies[t.id]?.confirmed : !f || stateOf(s, t) === f);
function sourcePage(source,n) {
  const page=source?.pages?.[n-1];
  if(!page || !source.pdf)return '';
  return '<a class="catalogue-page" rel="noopener" target="_blank" href="' + esc(source.pdf) + '#page=' + n +
    '"><img src="' + esc(page.image) + '" alt="' + esc(page.label || 'Page '+n) + '"><span>Catalogue original · ouvrir la page ' + n + ' du PDF ↗</span></a>';
}
function referenceCard(s) {
  const catalogue=operationCatalogue(s);
  if (!catalogue) return card('Catalogue de référence',none('Aucun catalogue associé à cette opération.'),'','info-catalogue');
  const {support,source}=catalogue, id=support.id, page=Math.min(2,support.pages);
  const cover = source.pages?.[0]?.image ?
    '<a href="' + esc(route('production',{id,page:1})) + '"><img src="' + esc(source.pages[0].image) + '" alt="Voir la couverture du catalogue"></a>' : '';
  return card('Catalogue de référence','<div class="catalogue-intro">' + cover +
    '<div><h3>' + esc(source.title || support.name) + '</h3>' + (source.description ? none(source.description) : '') +
    tools(link(route('production',{id,page}),'Feuilleter le catalogue','text-action') +
      (source.pdf ? '<a class="text-action" target="_blank" rel="noopener" href="' + esc(source.pdf) + '">PDF original ↗</a>' : '')) +
    '</div></div>','','info-catalogue');
}

function milestones(s,q) {
  const state = q.get('etat') || '', support = q.get('support') || '';
  const tasks = s.tasks.filter(task => (!support || task.support === support) && (!state || (state === 'fait') === task.done));
  const names = new Map(s.supports.map(x => [x.id,productionSupportName(s,x)]));
  const filters = sel('taskfilter','État',[['','Tous'],['ouvert','À faire'],['fait','Terminés']],state) +
    sel('tasksupport','Support',[['','Tous'], ...names],support) + (s.op.closed ? '' : btn('schedule','Générer le rétroplanning'));
  const rows = tasks.map(task => {
    const label = task.done ? 'Terminé' : 'À faire';
    return [esc(task.name),esc(names.get(task.support) || 'Général'),esc(dateLabel(task.due)),
      s.op.closed ? tag(label) : btn('task',label,task.id)];
  });
  return '<section class="sheet info-dates"><details id="dates"' + (q.get('jalons') === '1' ? ' open' : '') +
    '><summary>Dates et jalons <span>' + quantity(s.tasks.filter(t => !t.done).length,'jalon à faire','jalons à faire') +
    '</span></summary>' + none('Période commerciale du ' + dateLabel(s.op.start) + ' au ' + dateLabel(s.op.end) + '.') +
    (s.kitFrame ? none('Engagements du ' + dateLabel(s.kitFrame.open) + ' au ' + dateLabel(s.kitFrame.close) + '.') : '') +
    '<div class="filters">' + filters + '</div>' +
    (rows.length ? recordTable(['Jalon','Support','Échéance','État'],rows) : none('Aucun jalon pour cette sélection.')) + '</details></section>';
}

export function info(s, q) {
  const o = s.op, t = totals(s);
  const summary = card('Informations',
    row('Objectif commercial',o.objective || 'À renseigner','') +
    row('Pilotage',[o.owner,o.contact].filter(Boolean).join(' · ') || 'À renseigner',''),
    o.closed ? '' : btn('edit-info','Modifier'),'info-summary');

  const missing = s.products.filter(p => p.price == null);
  const review = s.supports.find(x => x.review || x.needsNewProof || x.state === 'En revue');
  const pending = t.heritage || t.attente;
  const actions = [
    row(t.heritage ? 'Confirmer les sélections' : pending ? 'Recueillir les réponses' : 'Consulter les réponses',
      pending ? quantity(pending,'magasin à relancer','magasins à relancer') : quantity(t.confirmed,'participation confirmée','participations confirmées'),
      link(route('participants',{filtre:t.heritage ? 'heritage' : t.attente ? 'attente' : ''}),pending ? 'Voir les magasins' : 'Voir les réponses','text-action')),
    row(missing.length ? 'Compléter les prix' : 'Contrôler l’offre',
      missing.length ? quantity(missing.length,'prix manquant','prix manquants') : quantity(s.products.length,'référence','références'),
      link(route('produits',{id:missing[0]?.id}),missing.length ? 'Corriger' : 'Voir les produits','text-action')),
    row(review ? 'Relire le support' : 'Suivre la production',
      review ? productionSupportName(s,review) : quantity(s.supports.length,'support'),
      link(route('production',{id:review?.id}),review ? 'Ouvrir le BAT' : 'Voir les supports','text-action'))
  ];
  const network = [
    ['engagements','Engagements confirmés',t.confirmed],
    ['heritage','Sélections à confirmer',t.heritage],
    ['attente','En attente',t.attente],
    ['non','Non participants',t.non]
  ].map(([filter,label,count])=>choice(route('participants',{filtre:filter}),label,false,count)).join('');
  return summary + referenceCard(s) + card('À préparer',actions.join(''),'','info-tasks') +
    card('Engagement du réseau','<div class="network-counts">' + network + '</div>','','info-network') +
    milestones(s,q);
}
const quantities = new Intl.NumberFormat('fr-FR');
function confirmedChoices(s, answer) {
  if (!answer?.confirmed || answer.yn !== 'yes') return ['—', '—', '—'];
  const printed = answer.media?.[0] && answer.copies > 0 ? quantities.format(answer.copies) : 'Aucun';
  const kits = [...s.config.kits,...s.config.items].filter(item => answer.counts?.[item.id] > 0)
    .map(item => quantities.format(answer.counts[item.id]) + ' × ' + item.name);
  const receivedKit = s.kit && (answer.kit || s.kitFrame?.kit === 'inclus');
  const digital = receivedKit ? 'Kit digital' : answer.media?.[1] ? s.config.digitalKits.find(kit => kit.id === answer.digital)?.name : null;
  return [printed, kits.join(' · ') || 'Aucun', digital || 'Aucun'];
}

export function participants(s, q) {
  const stores = participantsOf(s), t = totals(s), demo = isBricoDemo(s);
  const opened = !!s.engagementsOpened;
  const f = q.get('filtre') || '';
  const version = q.get('version');
  const confirmed = store => s.replies[store.id]?.confirmed && s.replies[store.id].yn === 'yes';
  const bySupport=q.get('par')==='support';
  const kitCounts=s.kit?kitDemand(s).counts:null;
  const included=s.kitFrame?.kit==='inclus';
  const poster=kitOptions(s).poster;
  const byKit = store => {
    const reply=s.replies[store.id];
    return confirmed(store)&&!reply.review&&(reply.kit||included);
  };
  const customFilters = kitCounts?{
    kit:byKit,'sans-kit':store=>confirmed(store)&&!s.replies[store.id].review&&!byKit(store),
    affiche:store=>confirmed(store)&&s.replies[store.id].counts?.[poster.id]>0,
    media:store=>confirmed(store)&&s.replies[store.id].budget>0,oui:confirmed
  }:{};
  const matching = Object.hasOwn(customFilters,f)?stores.filter(customFilters[f]):filterStores(s,f==='tous'?'':f);
  const rows = matching.filter(store => !version || (confirmed(store) && s.replies[store.id].v === version));
  const page = Math.max(1, Math.min(Math.ceil(rows.length/25), parseInt(q.get('page'),10)||1));
  const x = stores.find(t => t.id === q.get('id'));
  const r = x && s.replies[x.id];
  const url = (params={}) => route('participants',{filtre:f||'tous',version,...params});
  if (x && !bySupport) {
    const group = s.targetGroups?.find(g => g.id === x.groupId);
    return backTo(url({page}),'Participants') + card(x.name,
      row('Version affectée',x.assigned ? versionLabel(s,x.assigned) : 'À affecter',esc(group?.name || '')) +
      row('Réponse du magasin',r?.review ? 'À revoir' : r?.confirmed ? 'Confirmée' : r ? 'Brouillon' : 'À recueillir',
        link(route('participation',{id:x.id}),'Ouvrir le parcours magasin','text-action')) +
      (confirmed(x) ? row('Version retenue',versionLabel(s,r.v),'') +
        confirmedChoices(s,r).map((value,i)=>row(['Exemplaires du tract','Kit PLV','Pack digital'][i],value,'')).join('') : '') +
      (r?.demo ? none('Réponse de démonstration') : ''),
      s.op.closed ? '' : btn('invite','Accès magasin',x.id),'store-record');
  }

  const versions = displayVersions(s).map(v => {
    const count = eligible(s,v.id).length;
    const committed = stores.filter(store => confirmed(store) && s.replies[store.id].v === v.id).length;
    return '<div class="stat"><h3>' + esc(versionLabel(s,v.id)) + '</h3>' +
      (v.desc ? '<span>' + esc(v.desc) + '</span>' : '') +
      tools('<a class="text-action" href="' + esc(route('produits',{v:v.id})) + '" aria-label="' + count + ' référence(s)">' +
        quantity(count,'référence') + '</a>' +
        link(url({filtre:'engagements',version:v.id}),quantity(committed,'engagement'),'text-action')) + '</div>';
  }).join('');
  const setup = versions ? card('Versions de l’offre','<div class="version-list">' + versions + '</div>','','version-summary') : '';
  const responseAction = !demo || s.op.closed ? '' : !opened ? btn('open-engagements','Ouvrir les engagements','','primary') :
    stores.some(t=>!s.replies[t.id]) ? btn('demo-replies','Charger les réponses de démonstration','','primary') : '';
  const navigation = '<nav class="record-switch" aria-label="Vue des participants">' +
    choice('#participants','Par magasin',!bySupport) + choice('#participants?par=support','Par support',bySupport) + '</nav>';
  const context = '<div class="participant-context">' + navigation + none(stores.length + ' points de vente ciblés sur ' +
    s.stores.length + ' dans le réseau.') + '</div>';
  const supportTotals = kitCounts ? none(kitCounts.posters+' affiches confirmées · Budget média '+euros(kitCounts.budget)) : '';
  if (bySupport) {
    const supportCounts = kitCounts ? [
      ['Kit digital',quantity(kitCounts.shops,'kit'),link('#participants?filtre=kit','Destinataires','text-action')],
      ['Sans kit digital',kitCounts.yes-kitCounts.shops,link('#participants?filtre=sans-kit','Voir les magasins','text-action')],
      ['Affiches',quantity(kitCounts.posters,'affiche'),link('#participants?filtre=affiche','Commandes','text-action')],
      ['Diffusion locale',esc(euros(kitCounts.budget)),link('#participants?filtre=media','Budgets engagés','text-action')]
    ] : [...s.config.kits,...s.config.items].filter(item=>item.on).map(item=>{
      const matched=stores.filter(store=>confirmed(store)&&s.replies[store.id].counts?.[item.id]>0);
      return [esc(item.name),quantities.format(matched.reduce((n,store)=>n+s.replies[store.id].counts[item.id],0)),matched.length];
    });
    return card('Participants',context + (supportCounts.length ?
      recordTable(['Support','Volume confirmé','Magasins'],supportCounts) : none('Aucun support configuré.')),
      tools(responseAction + btn('refresh','Actualiser les réponses')),'participant-list') + setup;
  }

  const filters = [['tous','Tous',stores.length],['engagements','Engagements confirmés',t.confirmed],
    ['heritage','À confirmer',t.heritage],['attente','En attente',t.attente],['non','Non participants',t.non]];
  const more = [['confirmed','Réponses confirmées'],['engage','Engagés et à confirmer'],
    ...(kitCounts ? [['kit','Kit confirmé'],['sans-kit','Participants sans kit'],['affiche','Affiches'],['media','Diffusion locale']] : [])];
  const selected = f || 'tous';
  const standard = !version && filters.some(([key]) => key === selected);
  const extra = version ? versionLabel(s,version) : more.find(([key])=>key===selected)?.[1];
  const tabs = '<nav class="record-tabs" aria-label="Filtrer les participants">' +
    filters.map(([key,label,count])=>choice(url({filtre:key,version:''}),label,standard && key === selected,count)).join('') +
    (!standard ? choice(url(),extra || 'Sélection',true,rows.length) : '') +
    '<details class="other-filters"><summary>Autres filtres</summary>' +
    tools(more.map(([key,label])=>link(url({filtre:key,version:''}),label,'text-action')).join('')) + '</details></nav>';
  const tableRows = rows.slice((page-1)*25,page*25).map(store => {
    const answer=s.replies[store.id], state=stateOf(s,store);
    const status=answer?.review?'À revoir':state==='engage'&&!confirmed(store)?'À confirmer':statNames[state]||'À renseigner';
    return [link(url({id:store.id,page}),store.name,'record-link'),tag(status,answer?.review ? 'warn' : confirmed(store) ? 'good' : ''),
      confirmed(store)?esc(versionLabel(s,answer.v)):'—', ...confirmedChoices(s,answer).map(esc),
      ...(s.op.closed ? [] : [btn('invite','Accès magasin',store.id,'text-action')])];
  });
  const result = rows.length ? recordTable(['Point de vente','Participation','Version retenue','Tracts','Kit PLV','Pack digital',
    ...(s.op.closed ? [] : [''])],tableRows) : none('Aucun participant dans cette sélection.');
  const pagination = rows.length <= 25 ? '' : '<nav class="record-pagination" aria-label="Pages des participants">' +
    (page > 1 ? link(url({page:page-1}),'Précédente') : '') + '<span>Page ' + page + ' sur ' + Math.ceil(rows.length/25) + '</span>' +
    (page*25 < rows.length ? link(url({page:page+1}),'Suivante') : '') + '</nav>';
  const reminder = !s.op.closed && rows.some(store=>!s.replies[store.id]?.confirmed && store.status !== 'non') ?
    btn('reminder','Préparer une relance',f==='tous'?'':f,responseAction ? 'act' : 'primary') : '';
  return card('Participants',context + tabs + result + pagination + supportTotals,
    tools(responseAction + reminder + btn('refresh','Actualiser les réponses','', 'text-action')),'participant-list') + setup;
}

export function viewFilter(key,label,values,selected,all='Tous') {
  return '<label class="field">'+esc(label)+'<select aria-label="'+esc(label)+'" data-screen-filter="'+esc(key)+'">'+
    [[ '',all],...values.map(v=>Array.isArray(v)?v:[v,v])].map(([value,name])=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>';
}
export function pim(s, q) {
  const v = q.get('v') || '', rayon = q.get('rayon') || '', recherche = q.get('recherche');
  const assortment = v ? eligible(s,v) : s.products;
  const ps = assortment.filter(p=>!rayon || (p.rayon || 'À renseigner') === rayon);
  const rows = ps.map(p => {
    const href = route('produits',{v,rayon,id:p.id,recherche});
    const image = globalThis.StudioProductSheet?.mediaFor(p,s.op.id).find(media => media.kind==='image');
    const thumbnail = image ? '<img src="' + esc(image.url) + '" width="40" height="40" alt="" loading="lazy">' : '';
    const subtitle = [p.ref || p.id,p.rayon].filter(Boolean).join(' · ');
    const product = '<div class="product-summary">' + thumbnail + '<div>' + link(href,p.name,'record-link') +
      '<small>' + esc(subtitle) + '</small></div></div>';
    return [product,p.pack ? esc(p.pack) : '<span class="sub" title="Conditionnement non précisé">—</span>',
      p.versions.map(id => esc(versionLabel(s,id))).join(' · ') || tag('À affecter','warn'),
      p.price == null ? tag('Prix manquant','warn') : '<strong>' + esc(euros(p.price)) + '</strong>'];
  });
  const tabs = '<nav class="record-tabs" aria-label="Versions de l’offre">' + [['','Toutes les versions'], ...versionOptions(s)]
    .map(([key,label])=>choice(route('produits',{v:key,rayon,recherche}),label,key===v)).join('') + '</nav>';
  const filter = viewFilter('rayon','Rayon',[...new Set(s.products.map(p=>p.rayon||'À renseigner'))].sort(),rayon,'Tous les rayons');
  const references = quantity(s.products.length,'référence distincte','références distinctes');
  const result = rows.length ? recordTable(['Produit','Conditionnement','Versions éligibles','Prix TTC'],rows) : none('Aucun produit pour ces critères.');
  return card('Produits',tabs + '<div class="pim-results">' + filter + result + '</div>',
    tools('<span class="meta">' + (v || rayon ? ps.length + ' sur ' : '') + references + '</span>' +
      (s.op.closed ? '' : btn('new-product','Ajouter une référence','','primary'))),'pim-list');
}
export function productForm(s, p) {
  return '<form id="product" data-id="' + esc(p.id) + '"><div class="fields">' + field('name', 'Libellé', p.name, 'text', 'required') +
    field('ref', 'Référence commerciale', p.ref || '') + field('pack', 'Conditionnement', p.pack) + field('price', 'Prix national TTC (€)', p.price,
      'number', 'min=".01" step=".01"') +
    field('brand', 'Marque', p.brand) + field('rayon', 'Rayon', p.rayon) +
    sel('priority','Priorité de l’offre',Object.entries(priorityNames),p.priority || 'standard') +
    '</div><label class="field">Description<textarea name="description" maxlength="1800">' + esc(p.description || '') +
    '</textarea></label>' + field('note', 'Mentions', p.note) + '<fieldset><legend>Versions éligibles</legend>' + checks('versions', versionOptions(s), p.versions) +
    '</fieldset><div class="actions"><button class="btn" type="button" data-ps-back>Annuler</button>' + submit('Enregistrer la fiche') + '</div></form>';
}

function variantPanel(s, support) {
  const rows = [];
  for (const store of s.stores) {
    const saved = (support.variants || []).find(z => z.store === store.id);
    const prices = localVariantPrices(s, support, store.id);
    const current = saved && variantCurrent(s, support, saved);
    if (!saved && !Object.keys(prices).length) continue;
    const amounts = Object.keys(prices).length ? prices : saved.prices;
    const detail = Object.entries(amounts).map(([id, price]) => {
      const product = s.products.find(p => p.id === id);
      return (product?.name || id) + (product ? (pageFor(support,product)?' · page '+pageFor(support,product):' · à placer') : '') + ' · ' + euros(price) + ' TTC';
    }).join(', ');
    const key = support.id + '|' + store.id;
    const actions = current ? tag('Validée', 'good') : (saved ? tag('À revoir', 'warn') : '') + (!s.op.closed && Object.keys(prices).length ? btn('variant', 'Valider la variante',
      key) : '') + (saved && !s.op.closed ? btn('removeVariant', 'Retirer du support', key) : '');
    rows.push(row(store.name, detail, actions));
  }
  return card('Variantes locales', rows.join('') || none('Aucun prix local distinct et confirmé pour ce support.'));
}
function productionLink(id,page=1,style='text-action') {
  return link(route('production',{id,atelier:'suivi',page}),'Ouvrir la production',style);
}
function creativeExport(s,x) {
  return x.products.length && !s.op.closed && !x.syncConflict ? btn('creative-selection','Exporter pour Creative',x.id,'secondary-action') : '';
}
function supportStatus(x) {
  const attention = compositionBlocker(x) ? (x.unplaced?.length ? 'À placer' : 'À vérifier') :
    x.review || x.needsNewProof ? 'À revoir' : '';
  return tag(x.state,['Validé','Remis'].includes(x.state) && !attention ? 'good' : x.state === 'En revue' ? 'violet' : '') +
    (attention ? ' ' + tag(attention,'warn') : '');
}
export function supportTypeFilters(supports, typology, {params={},format='',typologies=supportTypologies}={}) {
  const tabs = [['','Tous les supports'], ...Object.entries(typologies)].map(([key,label]) => {
    const items = supports.filter(support => !key || supportTypology(support) === key);
    const href = route('supports',{...params,typologie:key,format:items.some(support => support.format === format) ? format : ''});
    return '<a class="chip' + (key === typology ? ' active' : '') + '" href="' + esc(href) + '"' +
      (key === typology ? ' aria-current="page"' : '') + '>' + esc(label) + ' <span>' + items.length + '</span></a>';
  }).join('');
  return '<nav class="filters support-typologies" aria-label="Typologies de supports">' + tabs + '</nav>';
}
function preparationSupports(s, q) {
  const typology = isSupportTypology(q.get('typologie')) ? q.get('typologie') : '';
  const matching = s.supports.filter(support => !typology || supportTypology(support) === typology);
  const formats = [...new Set(matching.map(support => support.format).filter(Boolean))].sort();
  const format = formats.includes(q.get('format')) ? q.get('format') : '';
  const rows = matching.filter(support => !format || support.format === format).map(support => [
    '<strong>' + esc(productionSupportName(s,support)) + '</strong>',esc(supportTypologies[supportTypology(support)]),
    esc(support.format || 'À préciser'),esc(support.products.length),
    link(route('supports',{typologie:typology,format,id:support.id}),'Voir le dispositif','text-action')
  ]);
  const matrix = link(route('supports',{vue:'matrice',typologie:typology,format}),'Affecter les produits','primary');
  return card('Supports à préparer',supportTypeFilters(s.supports,typology,{format}) +
    '<div class="filters">' + viewFilter('format','Format',formats,format,'Tous les formats') + '</div>' +
    (rows.length ? recordTable(['Support','Typologie','Format','Produits',''],rows) : none('Aucun support pour ces critères.')),
    '<div class="support-list-actions">' + matrix + (s.op.closed ? '' : btn('new-device','Ajouter un support')) + '</div>','support-list');
}

function productionSupports(s,q) {
  const state = q.get('state') || '';
  const states = [...new Set(s.supports.map(y=>y.state).filter(Boolean))].sort();
  const rows = s.supports.filter(x => !state || x.state === state).map(x => [
    '<strong>' + esc(productionSupportName(s,x)) + '</strong>',
    link(route('production',{id:x.id,state}),'BAT R'+x.revision,'record-link'),supportStatus(x),
    tools(productionLink(x.id) + creativeExport(s,x))
  ]);
  return card('Supports en production','<div class="filters">' + viewFilter('state','État du support',states,state,'Tous les états') + '</div>' +
    (rows.length ? recordTable(['Support','Révision','État',''],rows) : none('Aucun support pour ces critères.')),
    '<div class="support-list-actions">' + link(route('supports',{vue:'matrice'}),'Affecter les produits') +
      (s.kit ? link(route('production',{vue:'kit'}),'Atelier digital','primary') : '') + '</div>','support-list');
}

function device(s,x,q,pg) {
  const title = productionSupportName(s,x);
  const matrix = route('supports',{vue:'matrice',typologie:q.get('typologie'),support:x.id});
  const form = '<form id="support" data-id="' + esc(x.id) + '"><fieldset' + (s.op.closed ? ' disabled' : '') + '>' +
    (x.participantItemId === 'a1' ? none('Quantité d’affiches à saisir par point de vente dans Ma participation.') : '') +
    '<div class="fields">' + sel('typology','Typologie',Object.entries(supportTypologies),supportTypology(x)) +
    field('format','Format attendu',x.format) +
    sel('scope','Version commerciale',[['Toutes','Toutes les versions'],...versionOptions(s)],x.scope || 'Toutes') +
    field('note','Consignes et quantités attendues',x.note) + '</div>' +
    (s.op.closed ? '' : '<div class="actions">' + submit('Enregistrer le dispositif') + '</div>') + '</fieldset></form>';
  const products = '<span>' + quantity(x.products.length,'produit affecté','produits affectés') + '</span>';
  return backTo(route('supports',{typologie:q.get('typologie'),format:q.get('format')}),'Supports à préparer') +
    card(title,form + tools(products + link(matrix,'Voir les affectations','text-action') + creativeExport(s,x)),
      tools(link(route('production',{id:x.id}),'Voir les révisions','text-action') + productionLink(x.id,pg,'act')),'support-record') +
    variantPanel(s,x);
}

function archivedProof(s,x,revision) {
  const records = x.history.filter(h => String(h.revision) === revision);
  const baseline = String(x.reviewBaseline?.revision) === revision ? x.reviewBaseline : null;
  const archived = records.findLast(h => h.decision !== 'Nouvelle révision') || baseline || records.at(-1);
  const details = archived ? row('Décision conservée',archived.decision,tag('Archive')) +
    (archived.file ? row('Fichier de la révision',archived.file,'') : '') +
    (archived.attachment ? btn('get-file',archived.attachment.name,archived.attachment.id) : '') +
    (archived.products?.length ? recordTable(['Référence','Page','Prix TTC'],archived.products.map(p => [
      esc(p.name || p.id),esc(p.page || '—'),esc(euros(p.price))
    ])) : none('Aucun relevé produit conservé pour cette décision.')) : none('Cette révision est indisponible dans ce dossier.');
  return card(productionSupportName(s,x) + ' · BAT R' + revision,details,link(route('production',{id:x.id}),'Revenir au BAT actuel'));
}

function changesList(title,changes) {
  if (!changes?.length) return '';
  return '<details><summary>' + esc(title) + '</summary><ul>' +
    changes.map(text=>'<li>' + esc(text) + '</li>').join('') + '</ul></details>';
}

function proofHistory(x) {
  const history = x.history.slice().reverse().map(h => row('R' + h.revision + ' · ' + h.decision,h.comment || 'Décision enregistrée',
    tools(esc(dateLabel(h.at.slice(0,10))) +
      (h.revision !== x.revision ? link(route('production',{id:x.id,revision:h.revision}),'Ouvrir R' + h.revision,'text-action') : '') +
      changesList('Changements consignés',h.changes) + (h.attachment ? btn('get-file',h.attachment.name,h.attachment.id) : ''))));
  return card('Historique des décisions',history.join('') || none('Aucune nouvelle décision enregistrée.'));
}

function proof(s,x,pg) {
  const pageSelect = sel('batpage','Page du BAT',Array.from({length:Math.min(x.pages,200)},(_,i)=>[String(i+1),'Page '+(i+1)]),String(pg));
  const rows = s.products.filter(p => pageFor(x,p)===pg).map(p=>[
    link(route('produits',{id:p.id}),p.name,'record-link'),p.price == null ? tag('Prix manquant','warn') : esc(euros(p.price))
  ]);
  const page = sourcePage(sourceCatalogue(s,x),pg);
  const offer = rows.length ? recordTable(['Offre sur cette page','Prix national TTC'],rows) : none('Aucun produit placé sur cette page.');
  const actions = (x.file && /^https:\/\//i.test(x.file) ? '<a class="text-action" target="_blank" rel="noreferrer" href="' + esc(x.file) +
    '">Ouvrir le fichier de travail</a>' : '') + (x.attachment ? btn('get-file',x.attachment.name,x.attachment.id) : '') +
    link(route('supports',{id:x.id}),'Ouvrir le dispositif','text-action') +
    (!s.op.closed && !x.layoutBrief && x.review ? btn('decision','Nouvelle révision',x.id+'|Nouvelle révision') : '');
  return card(productionSupportName(s,x) + ' · BAT R' + x.revision,
    changesList('Modifications depuis la dernière revue',reviewChanges(s,x)) +
    '<div class="filters">' + pageSelect + (x.decider ? none('Validation · ' + x.decider) : '') + '</div>' +
    '<div class="proof-page">' + page + offer + '</div>' + tools(actions),
    tools(supportStatus(x) + productionLink(x.id,pg,'primary')),'proof-record') + proofHistory(x);
}

export function supports(s, q, prodMode = false) {
  const x = s.supports.find(item=>item.id===q.get('id'));
  if (!x) return prodMode ? productionSupports(s,q) : preparationSupports(s,q);
  const pg = Math.max(1,Math.min(x.pages,Number(q.get('page')) || 1));
  if (!prodMode) return device(s,x,q,pg);
  const revision = q.get('revision');
  return backTo(route('production',{state:q.get('state')}),'Supports en production') +
    (revision && revision !== String(x.revision) ? archivedProof(s,x,revision) : proof(s,x,pg));
}

export function flows(s, q, back) {
  const id = q.get('id');
  const stage=q.get('statut')||'';
  const selected=s.flows.filter(f=>id?f.id===id:!stage||f.stage===stage);
  return card('Flux', none('Contrôler l’offre par version, générer un fichier et consigner sa remise.') + (id ? (back||link('#flux', 'Tous les flux')) : '<div class="filters">'+viewFilter('statut','État du flux',[...new Set(s.flows.map(f=>f.stage))],stage)+'</div>') + (!id&&!selected.length?none('Aucun flux pour ces critères.'):'') + (id && !
    selected.length ? none('Ce flux est indisponible dans le dossier.') : '') + selected.map(f => {
    const errors = flowAnomalies(s,f);
    const missingUnit = missingBonialUnit(s,f);
    const count = promoProducts(s,f.v,f.name).length;
    return '<section class="inset" style="margin:12px 0"><div class="hrow"><h3>' + esc(flowLabel(f.name)) + '</h3>' + tag(f.stage, f.stage === 'À corriger' ? 'warn' :
        '') + '</div><div class="filters">' + sel('flow-' + f.id, 'Version commerciale', [
        ['', 'À affecter'], ...versionOptions(s)
      ], f.v) + '</div>' + (f.v?none(count ? count+' produit'+(count===1?'':'s')+' dans la sélection de ce flux.' : 'Aucun produit sélectionné dans cette version.'):'') + (missingUnit?row(missingUnit.name,'Conditionnement à renseigner pour le flux Bonial',link(route('produits',{id:missingUnit.id}),'Corriger dans le PIM')):'') + errors.map(p => row(p.name, 'Prix national manquant', link(route('produits', {
        v: f.v,
        id: p.id
      }), 'Corriger dans le PIM'))).join('') + (f.checked ? none('Dernier contrôle · ' + new Date(f.checked).toLocaleString('fr-FR')) : '') +
      '<div class="actions">' + btn('check', 'Contrôler', f.id) + (f.stage === 'Contrôlé' && f.validated ? btn('generate', 'Générer le CSV', f.id) : '') + (f
        .rows?.length ? btn('download', f.review?'Télécharger l’ancienne remise':'Télécharger le fichier généré', f.id) : '') + (f.stage === 'Généré' ? (isBricoDemo(s) ? btn('test-deposit','Déposer le CSV en recette',f.id,'primary') : btn('deliver', 'Enregistrer la remise', f.id)) :
        '') + '</div>' + (f.review ? none('L’offre a évolué depuis la remise. Relancez le contrôle.') : '') + (f.receipt ? none((isBricoDemo(s)?'Reçu de dépôt en recette · ':'Reçu de remise · ') + f
        .receipt) : '') + (f.rows?.length ? '<details><summary>Aperçu du CSV · '+f.rows.length+' offres</summary>'+
        table(['Référence','Offre','Conditionnement','Prix TTC','Version'],f.rows.slice(0,50).map(r=>tr(esc(r.reference),esc(r.libelle),esc(r.conditionnement),esc(euros(r.prix_ttc)),esc(versionLabel(s,r.version)))))+'</details>' : '') + (f.archive?.length ? '<details><summary>Fichiers précédents (' + f.archive.length + ')</summary>' + f.archive.map((h, i) => row(h
        .v + ' · ' + new Date(h.generated).toLocaleDateString('fr-FR'), h.receipt ? 'Reçu · ' + h.receipt : 'Fichier généré', btn('historic-flow',
          'Télécharger', f.id + '|' + i))).reverse().join('') + '</details>' : '') + '</section>'
  }).join(''))
}
