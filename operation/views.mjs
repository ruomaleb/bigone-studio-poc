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
export const card = (title, body, action = '') => '<section class="sheet"><div class="hrow sectionhead"><h2>' + esc(title) + '</h2>' + action + '</div>' + body +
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
const metric = (val, label, to) => '<a class="stat" href="' + esc(to) + '"><strong>' + esc(val) + '</strong><span>' + esc(label) + '</span></a>';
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
  if(!catalogue)return card('Catalogue de référence',none('Aucun catalogue source associé à cette opération.'));
  const {support,source}=catalogue, id=support.id, page=Math.min(2,support.pages);
  return card('Catalogue de référence','<div class="catalogue-intro">' + (source.pages?.[0]?.image ?
    '<a href="' + route('production',{id,page:1}) + '"><img src="' + esc(source.pages[0].image) + '" alt="Couverture du catalogue source"></a>' : '') +
    '<div><h3>' + esc(source.title || support.name) + '</h3>' + (source.description?none(source.description):'') + '<div class="actions">' +
    link(route('production',{id,page}),'Feuilleter le catalogue') + link(route('production',{id,atelier:'suivi',page}),'Ouvrir la production') + link('#produits','Consulter les fiches produits') +
    (source.pdf?'<a class="quiet" target="_blank" rel="noopener" href="' + esc(source.pdf) + '">Ouvrir le PDF original ↗</a>':'') + '</div></div></div>');
}
export function info(s, q) {
  const o = s.op,
    t = totals(s),
    miss = s.products.filter(x => x.price === null),
    next = s.supports.find(x => x.state === 'En revue') || s.supports[0];
  const summary = card('Informations', row('Objectif commercial', o.objective || 'À renseigner', '') + row('Pilotage', [o.owner, o.contact].filter(Boolean).join(
    ' · ') || 'À renseigner', ''), o.closed?'':btn('edit-info', 'Modifier'));
  const f = q.get('etat') || '',
    sup = q.get('support') || '',
    taskRows = s.tasks.filter(x => (!sup || x.support === sup) && (!f || (f === 'fait') === x.done));
  const jal = '<section class="sheet"><details id="dates" ' + (q.get('jalons') === '1' ? 'open' : '') +
    '><summary>Dates et jalons</summary><p class="sub">Période commerciale du ' + esc(o.start) + ' au ' + esc(o.end) + '.</p>' + (s.kitFrame?none('Engagements du '+s.kitFrame.open+' au '+s.kitFrame.close+'.'):'') + '<div class="filters">' + sel(
      'taskfilter', 'État', [
        ['', 'Tous'],
        ['ouvert', 'À faire'],
        ['fait', 'Terminés']
      ], f) + sel('tasksupport', 'Support', [
      ['', 'Tous'], ...s.supports.map(x => [x.id, x.name])
    ], sup) + (o.closed?'':btn('schedule', 'Générer le rétroplanning')) + '</div>' + table(['Jalon', 'Support', 'Échéance', 'État'], taskRows.map(x => tr(esc(x.name), esc(s
      .supports.find(y => y.id === x.support)?.name || 'Général'), esc(x.due), o.closed?tag(x.done?'Terminé':'À faire'):btn('task', x.done ? 'Terminé' : 'À faire', x.id)))) + '</details></section>';
  return summary + jal + referenceCard(s) + card('À préparer', row('Confirmer les choix de supports', t.heritage + ' sélections héritées · ' + t.attente +
      ' participations en attente.', link('#participants?filtre=heritage', 'Voir les participants')) + row(miss.length ? 'Compléter les produits utilisés' : 'Vérifier l’offre commerciale', miss.length ? miss.length + ' fiche(s) avec un prix manquant.' : s.products.length + ' références avec un prix renseigné.', link(route('produits', {
        id: miss[0]?.id
      }), 'Ouvrir le PIM')) + (next ? row('Relire les supports', next.name + ' · ' + next.state, link(route('production', {
      id: next.id
    }), 'Ouvrir le BAT')) : '')) +
    card('Engagement du réseau', '<div class="stats">' + metric(t.engage, 'Engagés', '#participants?filtre=engage') + metric(t.attente, 'En attente',
      '#participants?filtre=attente') + metric(t.non, 'Non participant', '#participants?filtre=non') + '</div>');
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
  const versions = '<div class="stats">' + displayVersions(s).map(v => {
    const count = eligible(s,v.id).length;
    return '<div class="stat"><h3>' + esc(versionLabel(s,v.id)) + '</h3>' +
      (v.desc ? '<span>'+esc(v.desc)+'</span>' : '') +
      link(route('produits',{v:v.id}),count+' référence(s)','quiet') + '</div>';
  }).join('') + '</div>';
  const counts = '<div class="stats">' + displayVersions(s).map(v => metric(
    stores.filter(store=>confirmed(store) && s.replies[store.id].v===v.id).length,
    versionLabel(s,v.id),url({filtre:'engagements',version:v.id})
  )).join('') + '</div>';
  const setup = card('Versions de l’offre',versions,
    demo && !opened && !s.op.closed?btn('open-engagements','Ouvrir les engagements','','primary'):'');
  const responseAction = demo && opened && !s.op.closed && stores.some(t=>!s.replies[t.id]) ?
    btn('demo-replies','Charger les réponses de démonstration','','primary') : '';
  const filters = [['tous','Tous'],['engagements','Engagements confirmés'],['heritage','Sélections héritées'],
    ['attente','En attente'],['confirmed','Confirmés'],['non','Non participants'],...(kitCounts?
      [['kit','Kit confirmé'],['sans-kit','Participants sans kit']]:[])];
  const supportCounts = kitCounts?[
    tr('Kit digital',kitCounts.shops+' kits',link('#participants?filtre=kit','Destinataires')),
    tr('Kit digital décliné',kitCounts.yes-kitCounts.shops,link('#participants?filtre=sans-kit','Voir les magasins')),
    tr('Affiches',kitCounts.posters+' affiches',link('#participants?filtre=affiche','Commandes')),
    tr('Diffusion locale',esc(euros(kitCounts.budget)),link('#participants?filtre=media','Budgets engagés'))
  ]:[...s.config.kits,...s.config.items].filter(item=>item.on).map(item=>{
    const matched=stores.filter(store=>confirmed(store)&&s.replies[store.id].counts?.[item.id]>0);
    return tr(esc(item.name),quantities.format(matched.reduce((n,store)=>n+s.replies[store.id].counts[item.id],0)),matched.length);
  });
  const navigation='<div class="filters">'+link('#participants','Par magasin',bySupport?'chip':'chip active')+
    link('#participants?par=support','Par support',bySupport?'chip active':'chip')+'</div>';
  const indicators='<div class="stats">'+metric(t.confirmed,'Engagements confirmés',url({filtre:'engagements',version:''}))+
    metric(t.heritage,'Sélections à confirmer',url({filtre:'heritage',version:''}))+'</div>'+counts;
  const supportTotals=kitCounts?none(kitCounts.posters+' affiches confirmées · Budget média '+euros(kitCounts.budget)):'';
  if(bySupport)return setup+card('Participants',navigation+indicators+
    table(['Support','Volume confirmé','Magasins'],supportCounts)+supportTotals,responseAction);
  return setup + card('Participants',navigation+
    none(stores.length+' points de vente ciblés sur '+s.stores.length+' dans le réseau.') + indicators +
    (demo&&!opened?none('Les engagements sont à ouvrir.'):'')+
    '<div class="filters">' + filters.map(([key,label]) => link(url({filtre:key,version:''}),label,
      'chip '+ (key === (f||'tous') && !version ? 'active' : ''))).join('')+
    (version ? tag(versionLabel(s,version),'violet') : '')+'</div>'+
    table(['Point de vente','Participation','Version retenue','Exemplaires du tract','Kit PLV','Pack digital',''],
      rows.slice((page-1)*25,page*25).map(store => {
        const answer=s.replies[store.id], state=stateOf(s,store);
        const status=answer?.review?'À revoir':state==='engage'&&!confirmed(store)?'À confirmer':statNames[state]||'À renseigner';
        return tr(link(url({id:store.id,page}),store.name,'quiet'),tag(status,confirmed(store)&&!answer.review?'good':''),
          confirmed(store)?tag(versionLabel(s,answer.v),'violet'):'—',
          ...confirmedChoices(s,answer).map(esc),s.op.closed?'':btn('invite','Accès magasin',store.id));
      }))+
    (rows.length ? '' : none('Aucun participant dans cette sélection.'))+
    (rows.length<=25 ? '' : '<div class="actions">'+(page>1?link(url({page:page-1}),'Précédente'):'')+
      '<span>Page '+page+' sur '+Math.ceil(rows.length/25)+'</span>'+(page*25<rows.length?link(url({page:page+1}),'Suivante'):'')+'</div>')+
    supportTotals + '<div class="actions">'+(s.op.closed?'':btn('reminder','Préparer une relance',f==='tous'?'':f))+btn('refresh','Actualiser les réponses')+'</div>',responseAction)+
    (x ? card(x.name,row('Version affectée',x.assigned?versionLabel(s,x.assigned):'À affecter',esc(s.targetGroups?.find(g=>g.id===x.groupId)?.name||''))+
      row('Réponse du magasin',r?.review?'À revoir':r?.confirmed?'Confirmée':r?'Brouillon':'À recueillir',
        link(route('participation',{id:x.id}),'Ouvrir le parcours magasin'))+
      (confirmed(x) ? row('Version retenue',versionLabel(s,r.v),'')+
        confirmedChoices(s,r).map((value,i)=>row(['Exemplaires du tract','Kit PLV','Pack digital'][i],value,'')).join('') : '')+
      (r?.demo?none('Réponse de démonstration'):'')) : '');
}

export function viewFilter(key,label,values,selected,all='Tous') {
  return '<label class="field">'+esc(label)+'<select aria-label="'+esc(label)+'" data-screen-filter="'+esc(key)+'">'+
    [[ '',all],...values.map(v=>Array.isArray(v)?v:[v,v])].map(([value,name])=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>';
}
export function pim(s, q) {
  const v = q.get('v') || '',
    assortment = v ? eligible(s, v) : s.products,
    rayon=q.get('rayon')||'',
    ps=assortment.filter(p=>!rayon||(p.rayon||'À renseigner')===rayon);
  const rows = ps.map(p => {
    const href = route('produits', {
      v,rayon,
      id: p.id
    });
    return tr(link(href, p.name, 'quiet'), esc(p.pack), p.versions.map(id => tag(versionLabel(s,id), 'violet')).join(' ') || tag('À affecter', 'warn'),
      p.price == null ? tag('Prix manquant', 'warn') : esc(euros(p.price)), link(href, 'Ouvrir', 'quiet'));
  });
  return card('Produits', '<div class="filters">'+viewFilter('rayon','Rayon',[...new Set(s.products.map(p=>p.rayon||'À renseigner'))].sort(),rayon,'Tous les rayons')+'</div><p class="sub">Offre commerciale de l’opération · ' + s.products.length + ' références distinctes.</p><div class="filters">' + [
      ['', 'Toutes les versions'], ...versionOptions(s)
    ].map(([key, label]) =>
      link(route('produits', {
        v: key,rayon
      }), label, 'chip ' + (key === v ? 'active' : ''))).join('') + '</div>' +
    table(['Produit', 'Conditionnement', 'Versions éligibles', 'Prix / anomalie', 'Fiche'], rows) + none(ps.length +
      ' référence(s) dans cette sélection.'), s.op.closed?'':btn('new-product', 'Ajouter une référence'));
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
function editorLinks(id,page=1) {
  return link(route('production',{id,atelier:'suivi',page}),'Ouvrir la production');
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
  const rows = matching.filter(support => !format || support.format === format).map(support => tr(
    esc(productionSupportName(s,support)), tag(supportTypologies[supportTypology(support)]), esc(support.format), esc(support.products.length),
    link(route('supports',{typologie:typology,format,id:support.id}),'Voir le dispositif')
  ));
  const matrix = link(route('supports',{vue:'matrice',typologie:typology}),'Affecter les produits');
  return card('Supports à préparer', supportTypeFilters(s.supports,typology,{format}) +
    '<div class="filters">' + viewFilter('format','Format',formats,format,'Tous les formats') + '</div>' +
    (rows.length ? table(['Support','Typologie','Format','Produits',''],rows) : none('Aucun support pour ces critères.')),
    '<div class="support-list-actions">' + matrix + (s.op.closed ? '' : btn('new-device','Ajouter un support')) + '</div>');
}
export function supports(s, q, prodMode = false) {
  const x = s.supports.find(x => x.id === q.get('id'));
  const state = q.get('state') || '';
  const visible = s.supports.filter(y => !state || y.state === state);
  const selection = y=>y.products.length&&!s.op.closed&&!y.syncConflict ? btn('creative-selection','Exporter pour Creative',y.id,'quiet') : '';
  const status=y=>compositionBlocker(y)?tag(y.unplaced?.length?'À placer':'À vérifier','warn'):y.review||y.needsNewProof?tag('À revoir','warn'):tag(y.state);
  const listing = prodMode ? card('Supports en production', none('De la composition à la validation du PDF.') +
    '<div class="filters">' + viewFilter('state','État du support',[...new Set(s.supports.map(y=>y.state).filter(Boolean))].sort(),state) + '</div>' +
    (!visible.length ? none('Aucun support pour ces critères.') : '') + '<div class="support-list-actions">'+
    link(route('supports',{vue:'matrice'}),'Affecter les produits')+
    (s.kit ? link(route('production',{vue:'kit'}),'Atelier digital') : '')+'</div>' +
    table(['Support','Révision','État',''], visible.map(y => tr(esc(productionSupportName(s,y)), esc('R' + y.revision), status(y), '<div class="actions">'+editorLinks(y.id)+selection(y)+'</div>')))) :
    preparationSupports(s,q);
  if (!x) return listing;
  const ps = s.products.filter(p => x.products.includes(p.id)),
    pg = Math.max(1, Math.min(x.pages, Number(q.get('page')) || 1));
  if (!prodMode) return listing + card(productionSupportName(s,x), editorLinks(x.id,pg) + '<form id="support" data-id="' + esc(x.id) + '"><fieldset'+(s.op.closed?' disabled':'')+'><div class="fields">' + (x.participantItemId === 'a1' ?
        '<p>Quantité d’affiches à saisir par point de vente dans Ma participation.</p>' : '') +
      sel('typology','Typologie',Object.entries(supportTypologies),supportTypology(x)) + field('format', 'Format attendu', x.format) +
      sel('scope', 'Version commerciale', [
        ['Toutes', 'Toutes les versions'], ...versionOptions(s)
      ], x.scope || 'Toutes') + field('note', 'Consignes et quantités attendues', x.note) + '</div>' +
      (s.op.closed?'':submit('Enregistrer le dispositif')) + '</fieldset></form><div class="actions">' +
      '<span>' + x.products.length + ' produit' + (x.products.length === 1 ? ' affecté' : 's affectés') + '</span>' +
      link(route('supports',{vue:'matrice',typologie:q.get('typologie'),support:x.id}),'Voir les affectations') + selection(x) +
      link(route('production', {
        id: x.id
      }), 'Voir les révisions') + '</div>') +
    variantPanel(s, x);
  const revision = q.get('revision');
  if (prodMode && revision && revision !== String(x.revision)) {
    const records = x.history.filter(h => String(h.revision) === revision);
    const baseline = String(x.reviewBaseline?.revision) === revision ? x.reviewBaseline : null;
    const archived = records.findLast(h => h.decision !== 'Nouvelle révision') || baseline || records.at(-1);
    const details = archived ? row('Décision conservée', archived.decision, tag('Archive')) +
      (archived.file ? row('Fichier de la révision', archived.file, '') : '') + (archived.attachment ? btn('get-file', archived.attachment.name, archived.attachment
        .id) : '') +
      (archived.products?.length ? table(['Référence', 'Page', 'Prix TTC'], archived.products.map(p => tr(esc(p.name || p.id), esc(p.page || '—'), esc(euros(p
        .price))))) : none('Aucun relevé produit conservé pour cette décision.')) : none('Cette révision est indisponible dans ce dossier.');
    return listing + card(productionSupportName(s,x) + ' · BAT R' + revision, details, link(route('production', {
      id: x.id
    }), 'Revenir au BAT actuel'));
  }
  const changes = reviewChanges(s, x);
  return listing + card(productionSupportName(s,x) + ' · BAT R' + x.revision, editorLinks(x.id,pg) + status(x) + (changes.length ? '<details><summary>Modifications depuis la dernière revue (' + changes
      .length + ')</summary><ul>' + changes.map(text => '<li>' + esc(text) + '</li>').join('') + '</ul></details>' : '') + (x.review ? ' ' + tag(
      'Nouvelle revue requise', 'warn') : '') + '<p>Décision attendue · ' +
    esc(x.decider) + '</p><div class="filters">' + sel('batpage', 'Page du BAT', Array.from({
      length: Math.min(x.pages, 200)
    }, (_, i) => [String(i + 1), 'Page ' + (i + 1)]), String(pg)) + '</div>' + sourcePage(sourceCatalogue(s,x),pg) + table(['Offre sur cette page', 'Prix national', 'Fiche'], ps.filter(p => pageFor(x,
      p) === pg).map(p => tr(link(route('produits',{id:p.id}),p.name,'quiet'), p.price === null ? tag('Prix manquant', 'warn') : esc(euros(p.price)), link(route('produits', {
      id: p.id
    }), 'Ouvrir le PIM')))) +
    '<div class="actions">' + (x.file && /^https:\/\//i.test(x.file) ? '<a class="act" target="_blank" rel="noreferrer" href="' + esc(x.file) +
      '">Ouvrir le fichier de travail</a>' : '') + (x.attachment ? btn('get-file', x.attachment.name, x.attachment.id) : '') + link(route('supports', {
      id: x.id
    }), 'Ouvrir le dispositif') + (!s.op.closed && !x.layoutBrief && x.review ? btn('decision','Nouvelle révision',x.id+'|Nouvelle révision'):'') + '</div>') + card('Historique des décisions', x.history.slice().reverse().map(h => row('R' + h.revision + ' · ' + h.decision, h.comment ||
      'Décision enregistrée', esc(h.at.slice(0, 10)) + (h.revision !== x.revision ? link(route('production', {
        id: x.id,
        revision: h.revision
      }), 'Ouvrir R' + h.revision) : '') + (h.changes?.length ? '<details><summary>Changements consignés</summary><ul>' + h.changes.map(text =>
        '<li>' + esc(text) + '</li>').join('') + '</ul></details>' : '') + (h.attachment ? btn('get-file', h.attachment.name, h.attachment.id) : ''))).join('') ||
    none(
      'Aucune nouvelle décision enregistrée.'));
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
