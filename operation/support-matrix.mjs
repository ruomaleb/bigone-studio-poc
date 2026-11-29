import {supportAllowsProduct} from '../server/model.mjs?v=20261129.9';
import {matrixTypologies,promoTypology,supportTypology} from '../server/support-typologies.mjs?v=20261129.9';
import {promoColumns} from '../server/promo-flows.mjs?v=20261129.9';
import {btn,card,esc,link,route,supportTypeFilters,viewFilter} from './views.mjs?v=20261129.9';

const normalize = value => value.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu,'');
const keyOf = (support,product) => JSON.stringify([support,product]);

export function supportMatrix(s,q,draft,saving) {
  const filters = {vue:'matrice',recherche:q.get('recherche'),rayon:q.get('rayon')};
  const typology = Object.hasOwn(matrixTypologies,q.get('typologie')) ? q.get('typologie') : '';
  const preferred = q.get('support');
  const allColumns = [...s.supports,...promoColumns(s)];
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
    viewFilter('rayon','Rayon',[...new Set(s.products.map(rayon))].sort(),filters.rayon,'Tous les rayons')+'</div>'+
    (typology===promoTypology?'<p class="sub">Sélection des produits par destination. Les exports appliquent aussi la version commerciale. '+
      link('#flux','Ouvrir Mes flux','quiet')+'</p>':'');
  const cells = products.map(product => '<tr><th scope="row"><strong>'+esc(product.name)+'</strong><small>'+esc(product.ref || product.id)+'</small></th>'+
    columns.map(support => {
      const key = keyOf(support.id,product.id);
      const saved = support.products.includes(product.id);
      const checked = draft.get(key) ?? saved;
      const unavailable = !saved && !supportAllowsProduct(support,product);
      const disabled = s.op.closed || unavailable || saving;
      const label = product.name+' · '+support.name+(unavailable?' · Hors version commerciale':'');
      return '<td class="'+(support.id === preferred ? 'focused' : '')+'"'+(unavailable?' title="Hors version commerciale"':'')+'>'+
        '<label><input type="checkbox" data-assignment="'+esc(key)+'" data-saved="'+Number(saved)+'" aria-label="'+esc(label)+'"'+
        (checked ? ' checked' : '')+(disabled ? ' disabled' : '')+'></label></td>';
    }).join('')+'</tr>').join('');
  const table = columns.length ? '<div class="support-matrix-scroll" role="region" aria-label="Matrice produits et supports" tabindex="0"><table style="--support-count:'+columns.length+'"><thead><tr>'+
    '<th scope="col">Produit</th>'+columns.map(support => '<th scope="col"'+(support.id === preferred?' class="focused"':'')+'>'+
      esc(support.name)+'<small>'+esc(support.configured===false?'À configurer':matrixTypologies[supportTypology(support)])+'</small></th>').join('')+
    '</tr></thead><tbody>'+cells+'</tbody></table></div>' : '<p class="sub">Aucun support dans cette typologie.</p>';
  const actions = s.op.closed ? '' : '<div class="support-matrix-actions"><span role="status" id="support-matrix-status">'+
    (draft.size ? draft.size+' modification'+(draft.size===1?'':'s')+' à enregistrer' : '')+
    '</span>'+btn('cancel-matrix','Annuler')+'<button type="submit" class="primary"'+
    (draft.size && !saving?'':' disabled')+'>Enregistrer les affectations</button></div>';
  return card('Affectation des produits',toolbars+
    '<form id="support-matrix">'+table+(!products.length?'<p class="sub" role="status">Aucun produit pour ces critères.</p>':'')+actions+'</form>',
    link(route('supports',{typologie:typology===promoTypology?'':typology}),'← Supports à préparer','quiet'));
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
