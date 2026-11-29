import {isDigitalCatalogue,sourceCatalogue} from './catalogue.mjs?v=20261129.9';
import {promoTypology} from './support-typologies.mjs?v=20261129.9';

const destinations = {
  bigone:'BigOne',
  bonial:'Bonial',
  shopfully:'Shopfully',
  fidme:'Fid’me',
  deepreach:'Deepreach'
};
const aliases = [
  ['bigone',/\bbig\s*one\b|\be\s*catalogue\b/],
  ['bonial',/\bbonial\b/],['shopfully',/\b(?:shop\s*fully|tiendeo)\b/],
  ['fidme',/\bfid\s*me\b/],['deepreach',/\bdeep\s*reach\b/]
];
export function promoDestinationKey(name) {
  const words = String(name).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  return aliases.find(([, matcher]) => matcher.test(words))?.[0] || 'destination-'+(words.replaceAll(' ','-')||String(name));
}
export function flowDestination(name) {
  const key=promoDestinationKey(name);
  return Object.hasOwn(destinations,key)?destinations[key]:name;
}
export const flowLabel=name=>String(name).replace(/\btiendeo\b/gi,destinations.shopfully);

export function promoSelection(s, key) {
  const selected=s.promoSelections?.[key];
  const previous=key==='shopfully'?s.promoSelections?.tiendeo:undefined;
  return previous && selected ? [...new Set([...selected,...previous])] : selected ?? previous;
}

export function savePromoSelection(s,key,products){
  (s.promoSelections ??= {})[key]=products;
  if(key==='shopfully')delete s.promoSelections.tiendeo;
}

export function promoProducts(s, version, name) {
  const selected = promoSelection(s,promoDestinationKey(name));
  const custom = selected ? new Set(selected) : null;
  return s.products.filter(product => product.versions.includes(version) && (!custom || custom.has(product.id)));
}

export function promoColumns(s) {
  const columns = new Map(Object.entries(destinations).map(([key,name]) => [key,{key,name,versions:new Set()}]));
  function add(name,versions=[]) {
    const key = promoDestinationKey(name);
    if (!columns.has(key)) columns.set(key,{key,name,versions:new Set()});
    for (const version of versions.filter(Boolean)) columns.get(key).versions.add(version);
  }
  for (const flow of s.flows) add(flow.name,[flow.v]);
  for (const support of s.supports) {
    const source = sourceCatalogue(s,support);
    for (const name of source?.destinations || []) add(name);
    if (!isDigitalCatalogue(support)) continue;
    const versions = source?.editions?.length ? source.editions.map(([, ,v])=>v) :
      support.scope && support.scope!=='Toutes' ? [support.scope] : s.config.versions.map(x=>x.id);
    add('BigOne',versions);
  }
  return [...columns.values()].map(({key,name,versions}) => ({
    id:'promo:'+key,key,name,typology:promoTypology,configured:versions.size>0,
    products:promoSelection(s,key) ?? s.products.filter(p=>p.versions.some(v=>versions.has(v))).map(p=>p.id)
  }));
}
