import {posterLayout, posterOffers} from './edition.mjs?v=20261214.1';

const same = (a,b) => a.length===b.length && a.every((value,i)=>value===b[i]);
const inScope = (x,p) => !x.scope || x.scope==='Toutes' || p.versions.includes(x.scope);
const reject = message => { throw Object.assign(new Error(message), {status:422}); };

// Only automatically repaginate the untouched A1 template. A title, a moved
// photo or an additional page may be part of a designer's work.
function isTemplate(s,x) {
  if (x.pages!==Math.max(1,x.products.length) || x.imageBlocks?.length || x.unplaced?.length) return false;
  const slots=x.products.length ? x.products : ['empty'];
  const initial=posterLayout(s,slots);
  const matches=(a,b)=>a && Object.entries(b).every(([key,v])=>key==='id'||a[key]===v);
  return x.products.every(id=>x.useByPage?.[id]===initial.useByPage[id] && matches(x.layout?.[id],initial.layout[id])) &&
    x.textBlocks?.length===initial.textBlocks.length &&
    initial.textBlocks.every((b,i)=>matches(x.textBlocks[i],b));
}

function resizeTemplate(s,x) {
  x.pages=Math.max(1,x.products.length);
  const template=posterLayout(s,x.products.length ? x.products : ['empty']);
  if (!x.products.length) {
    template.layout={};
    template.useByPage={};
  }
  // Keep the IDs of existing title and date blocks for the editor.
  template.textBlocks.forEach((b,i)=>{ if (x.textBlocks[i]) b.id=x.textBlocks[i].id; });
  Object.assign(x,template);
}

// Keep a suspended placement only for a product that is still being watched.
// In particular, never attach the outgoing SKU's coordinates to its successor.
function reconcileCustomLayout(x,old,added,waiting) {
  const link=x.posterSource;
  const suspended=link.suspended || [];
  for (const id of old.products.filter(id=>!x.products.includes(id))) {
    if (link.products.includes(id)) {
      suspended.push({id,page:old.useByPage?.[id],box:old.layout?.[id],waiting:!!old.unplaced?.includes(id)});
    } else if (!old.unplaced?.includes(id)) link.manualReview=true;
    if (x.layout) delete x.layout[id];
    if (x.useByPage) delete x.useByPage[id];
  }
  for (const id of added) {
    const saved=suspended.find(item=>item.id===id);
    if (x.layout?.[id]) continue;
    if (!saved?.box || saved.waiting || saved.page>x.pages || Object.values(x.useByPage||{}).includes(saved.page)) {
      waiting.add(id);
      continue;
    }
    (x.layout||={})[id]={...saved.box};
    (x.useByPage||={})[id]=saved.page;
  }
  link.suspended=suspended.filter(item=>!added.includes(item.id));
  if (!link.suspended.length) delete link.suspended;
}

// posterSource.products is the explicit watch list, not the contents of the
// whole source page. A new SKU on that page never opts itself into a poster.
export function refreshPosters(s,before,action) {
  const changed=[];
  const prior=new Map(before.supports.map(x=>[x.id,x]));
  const supports=new Map(s.supports.map(x=>[x.id,x]));
  for (const x of s.supports) {
    const link=x.posterSource;
    if (link?.mode!=='sync') continue;
    const old=prior.get(x.id);
    if (!old) continue; // Creation has its own page and selection checks.
    const parent=supports.get(link.id);
    if (!parent || parent.posterSource || link.page<1 || link.page>parent.pages) {
      const message='Page source introuvable. Dissociez les affiches pour reprendre la composition.';
      if (x.syncConflict!==message) { x.syncConflict=message; changed.push(x.id); }
      continue;
    }

    const onPage=new Set(posterOffers(s,parent,link.page)
      .filter(b=>!parent.unplaced?.includes(b.id)).map(b=>b.id));
    const available=new Set(s.products.filter(p=>onPage.has(p.id) && inScope(x,p) && inScope(parent,p)).map(p=>p.id));
    const direct=action==='supportAssignments' || action==='layout' || (action==='support' && old.scope===x.scope);
    if (direct && !same(x.products,old.products)) {
      const added=x.products.filter(id=>!old.products.includes(id));
      if (added.some(id=>!available.has(id))) reject('Choisissez un produit placé sur la page source ou dissociez les affiches.');
      const retained=link.products.filter(id=>!old.products.includes(id)||x.products.includes(id));
      link.products=[...new Set([...retained,...added])];
      if (link.products.length>3) reject('Trois produits suivis au maximum, y compris les références temporairement absentes de la page source.');
    }

    const next=link.products.filter(id=>available.has(id));
    const modified=!same(next,old.products);
    const waiting=new Set(x.unplaced || []);
    x.products=next;
    if (modified) {
      const added=next.filter(id=>!old.products.includes(id));
      // Respect any explicit placement just made on the poster itself.
      const placed=action==='layout' && added.some(id=>x.layout?.[id]);
      if (!placed && !link.suspended && !link.manualReview && isTemplate(before,old)) {
        resizeTemplate(s,x);
      } else {
        reconcileCustomLayout(x,old,added,waiting);
      }
      x.unplaced=next.filter(id=>waiting.has(id));
      for (const id of x.unplaced) {
        if (x.layout) delete x.layout[id];
        if (x.useByPage) delete x.useByPage[id];
      }
    }

    if (!next.length) x.syncConflict=link.products.length
      ? 'Aucun produit suivi disponible sur la page source pour cette version. Replacez un produit ou dissociez les affiches.'
      : 'Aucun produit suivi. Choisissez un produit de la page source ou dissociez les affiches.';
    else if (link.manualReview || link.suspended) x.syncConflict='Une affiche personnalisée a perdu son produit. Les textes et les images sont conservés. Vérifiez la page source ou dissociez les affiches.';
    else delete x.syncConflict;
    if (modified || x.syncConflict!==old.syncConflict) changed.push(x.id);
  }
  return changed;
}
