import {catalogueUrl} from '../server/brico.mjs?v=20261129.3';
import {compose,photo} from '../server/edition.mjs?v=20261214.1';
import {supportAllowsProduct} from '../server/model.mjs?v=20261214.1';

// Creative → Produits PIM → Importer un catalogue → Remplacer le catalogue
// de cette création. Sans remplacement, Creative conserve les anciens SKU.
// Les champs studio* informent les modèles, sans reconstituer des calques.
const slug = id => String(id).replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,75);
const reserved = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype']);

// Seuls les packshots publics livrés avec le POC sont exportables ici.
// Les URL du DAM peuvent contenir des signatures temporaires ou être privées.
function publicImage(url) {
  if (typeof url !== 'string' || !url) return;
  const root = new URL('../',catalogueUrl).href;
  const src = url.replace(/^\.\.\/assets\//,root);
  if (src.startsWith(root) && /^(?:brico-deco\/bd-(?:0[1-9]|1\d|2[01])|produits\/(?:cafe|emmental|champagne))\.webp$/.test(src.slice(root.length))) return src;
}

export function creativeSelection(s, x) {
  // Relire la sélection enregistrée, y compris si le demandeur avait gardé
  // une copie ancienne de la composition ou de son épreuve.
  const support = s.supports.find(item => item.id === x?.id);
  if (!support) throw Error('Support introuvable.');
  if (support.syncConflict) throw Error('Résolvez le conflit de synchronisation avant l’export Creative.');
  if (!support.products.length) throw Error('Affectez au moins un produit à ce support avant l’export Creative.');
  const byId = new Map(s.products.map(p => [p.id,p]));
  const blocks = new Map(compose(s,support).blocks.filter(b => b.kind === 'product').map(b => [b.id,b]));
  const seen = new Set();
  const products = support.products.map(id => {
    const p = byId.get(id);
    if (!p || !supportAllowsProduct(support,p)) throw Error('Référence absente ou hors assortiment. Vérifiez la matrice.');
    if (typeof id !== 'string' || !id || id !== id.trim() || id.length > 256 || /[<>"`\x00-\x1f]/.test(id) || reserved.has(id) || seen.has(id)) {
      throw Error('Référence incompatible avec Creative ou dupliquée.');
    }
    seen.add(id);
    if (!p.name?.trim() || p.name.length > 8192 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(p.name)) {
      throw Error('Vérifiez le libellé de la référence '+id+'.');
    }
    if (!Number.isFinite(p.price) || p.price < 0 || p.price > 1e7 || Number(p.price.toFixed(2)) !== p.price) {
      throw Error('Vérifiez le prix national TTC de la référence '+id+' dans le PIM.');
    }
    const block = !support.unplaced?.includes(id) && blocks.get(id);
    const item = {
      sku:id, name:p.name.trim(), price:p.price, currency:'EUR',
      studioOperation:s.op.id, studioSupport:support.id, studioRevision:support.revision,
      studioVersion:support.scope || 'Toutes', studioPlacement:block?'Placé':'À placer'
    };
    if (block) {
      Object.assign(item,{studioPage:block.page, studioXPercent:block.x, studioYPercent:block.y,
        studioWidthPercent:block.w, studioHeightPercent:block.h});
    }
    for (const [field,key] of [['brand','brand'],['ref','reference'],['pack','conditionnement'],['description','description']]) {
      if (typeof p[field] === 'string' && p[field].trim()) item[key]=p[field].trim();
    }
    const image = publicImage(photo(s,p));
    if (image) item.image = image;
    return item;
  });
  const name = 'Creative-'+slug(s.op.id)+'-'+slug(support.id)+'-R'+slug(support.revision)+'.json';
  return {name, blob:new Blob([JSON.stringify({products},null,2)],{type:'application/json;charset=utf-8'})};
}
