// Positions are percentages of the printed page, independent of the browser viewport.
import {sourceCatalogue,sourceProductMedia} from './catalogue.mjs?v=20261129.9';
const check = (ok, message, status = 422) => {
  if (!ok) throw Object.assign(new Error(message), {status});
};
const stamp = () => new Date().toISOString();
const bounded = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const short = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
function productMedia(s,p) {
  return Array.isArray(p.media)?p.media.filter(m=>m && /^https:\/\//i.test(m.url)):sourceProductMedia(s,p);
}
export function photo(s,p) {
  return productMedia(s,p).find(m=>m.kind==='image')?.url || '';
}
export function visuals(s,p) {
  return productMedia(s,p).filter(m=>['image','logo'].includes(m.kind)).map(m=>({url:m.url,label:m.label||p.name}));
}
// An assignment and its actual placement have separate lifetimes. An older
// dossier without unplaced keeps its original page fallback.
export function compositionBlocker(x) {
  if(x.syncConflict) return x.syncConflict;
  const waiting=x.unplaced?.filter(id=>x.products.includes(id)).length||0;
  if(waiting) return waiting===1?'Un produit est affecté mais reste à placer.':waiting+' produits affectés restent à placer.';
  if(x.imageBlocks?.some(b=>b.productId&&!x.products.includes(b.productId)))
    return 'Un visuel lié à un produit retiré subsiste. Retirez le visuel ou réaffectez le produit.';
  if(x.awaitingReplacement&&!x.products.length)
    return 'La dernière offre a été retirée. Ajoutez une offre ou confirmez un support sans produit.';
  return '';
}
export function checkComposition(x) {
  const reason=compositionBlocker(x);
  check(!reason,reason);
}
export function compose(s,x) {
  const groups = new Map();
  for (const p of s.products.filter(p=>x.products.includes(p.id)&&!x.unplaced?.includes(p.id))) {
    const page = Math.max(1,Math.min(x.pages, Number(x.useByPage?.[p.id] ?? p.page) || 1));
    if (!groups.has(page)) groups.set(page,[]);
    groups.get(page).push(p);
  }
  const blocks = [];
  for (const [page, products] of groups) {
    const cols = products.length===1 ? 1 : products.length>8 ? 3 : 2;
    const rows = Math.max(2,Math.ceil(products.length/cols));
    products.forEach((p,i)=>{
      const saved=x.layout?.[p.id];
      const box=saved?.page===page ? saved : {x:4+(i%cols)*92/cols,y:7+Math.floor(i/cols)*87/rows,w:92/cols-2,h:87/rows-2};
      blocks.push({id:p.id,kind:'product',name:p.name,price:p.price,image:photo(s,p),page,x:box.x,y:box.y,w:box.w,h:box.h});
    });
  }
  return {pages:x.pages,mode:'composition',coverPages:sourceCatalogue(s,x)?.coverPages||[],blocks:[...blocks,...structuredClone(x.textBlocks||[]),...structuredClone(x.imageBlocks||[])]};
}

export function canDerivePosters(s,support) {
  return !support.posterSource && (sourceCatalogue(s,support) || /\b(catalogue|prospectus|tract)\b/i.test(support.name));
}
export function posterOffers(s,support,page) {
  return compose(s,support).blocks.filter(block=>block.kind==='product' && block.page===page);
}
export function posterLayout(s, products) {
  const dates=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeZone:'UTC'});
  const format=day=>dates.format(new Date(day+'T12:00:00Z'));
  const dated=[s.op.start,s.op.end].every(day=>/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day)));
  const period=dated?'Du '+format(s.op.start)+' au '+format(s.op.end):'';
  const pageByProduct=products.map((id,i)=>[id,i+1]);
  return {
    useByPage:Object.fromEntries(pageByProduct),
    layout:Object.fromEntries(pageByProduct.map(([id,page])=>[id,{page,x:10,y:22,w:80,h:62}])),
    textBlocks:pageByProduct.flatMap(([,page])=>[
      {id:'txt-'+crypto.randomUUID(),kind:'text',name:s.op.title,page,x:8,y:5,w:84,h:12},
      ...(period?[{id:'txt-'+crypto.randomUUID(),kind:'text',name:period,page,x:8,y:88,w:84,h:7}]:[])
    ])
  };
}
export function proof(s,x,revision=x.revision) {
  const saved=(x.proofs||[]).find(p=>p.revision===revision);
  if (saved) return saved;
  if (revision!==x.revision) return null;
  const source=sourceCatalogue(s,x);
  if (source?.originalProof && x.revision===1 && !x.attachment && (!x.file || x.file.endsWith(source.pdf.replace(/^\.\./,'')))) {
    return {revision,pages:source.pages.length,mode:'catalogue',blocks:[]};
  }
  if(x.attachment || /^https:\/\//i.test(x.file||'')) {
    return {revision,pages:x.pages,mode:'file',file:x.attachment?'':x.file,attachment:x.attachment||null,blocks:[]};
  }
  return {revision,...compose(s,x)};
}
function freeze(s,x) {
  const current=proof(s,x);
  x.proofs ||= [];
  if (!x.proofs.some(v=>v.revision===current.revision)) x.proofs.push(structuredClone(current));
}
export function preserveProof(s,x) { freeze(s,x); }
export const pdfProofs = x => (x.proofs||[]).filter(p=>p.round && p.attachment?.mime==='application/pdf');
export const nextRound = x => (pdfProofs(x).at(-1)?.round || 0)+1;
export const pdfLimit = 12 * 1024 * 1024;

export function commercialVersions(s,x) {
  return x.commercialVersions ?? (s.config?.versions||[])
    .filter(v=>!x.scope || x.scope==='Toutes' || v.id===x.scope)
    .map(({id,name})=>({id,name}));
}

function briefContent(s,x) {
  const plan=compose(s,x);
  const {id,title,network,start,end}=s.op;
  const productById=new Map(s.products.map(p=>[p.id,p]));
  return {
    operation:{id,title,network,start,end},support:x.name,format:x.format,scope:x.scope||'Toutes',note:x.note||'',
    pages:plan.pages,source:sourceCatalogue(s,x)?.pdf||'',blocks:plan.blocks.map(b=>{
      const p=b.kind==='product' && productById.get(b.id);
      return p?{...b,ref:p.ref||p.id,brand:p.brand||'',pack:p.pack||'',note:p.note||''}:b;
    })
  };
}
export function briefOutdated(s,x) {
  return !!x.layoutBrief && JSON.stringify(x.layoutBrief.content)!==JSON.stringify(briefContent(s,x));
}
export function submitBrief(s,x) {
  checkComposition(x);
  check(!['Validé','Remis'].includes(x.state),'Rouvrez la production avant de modifier le brief.');
  const content=briefContent(s,x);
  check(content.blocks.length,'Placez un contenu avant de transmettre le brief.');
  if(x.layoutBrief && !briefOutdated(s,x)) return false;
  x.layoutBrief={version:(x.layoutBrief?.version||0)+1,at:stamp(),content};
  x.layoutDirty=false;
  if(pdfProofs(x).some(p=>p.revision===x.revision)) x.review=true;
  return true;
}
export function publishPdf(s,x,attachment,pages) {
  checkComposition(x);
  check(x.layoutBrief && !briefOutdated(s,x),'Transmettez le brief à jour avant le dépôt du PDF.');
  const round=nextRound(x);
  const prior=pdfProofs(x).at(-1);
  check((round===1 && !['Validé','Remis'].includes(x.state)) || ['En corrections','En préparation'].includes(x.state),
    'Demandez une nouvelle version avant de déposer un autre PDF.',409);
  check(Number.isInteger(pages) && bounded(pages,1,200),'Le PDF doit contenir entre 1 et 200 pages.');
  freeze(s,x);
  if(prior?.revision===x.revision || x.state!=='En préparation' || proof(s,x).mode!=='composition' || (x.comments||[]).some(c=>c.revision===x.revision)) x.revision++;
  x.attachment=attachment;
  x.file='';
  x.proofs=x.proofs.filter(p=>p.revision!==x.revision);
  x.proofs.push({revision:x.revision,round,pages,mode:'file',attachment,blocks:[],sent:stamp(),
    briefVersion:x.layoutBrief.version,commercialVersions:commercialVersions(s,x)});
  x.state='En revue';
  delete x.obsoleteProducts;
  delete x.needsNewProof;
  x.review=false;
  x.layoutDirty=false;
  return round;
}
export function editLayout(s,x,p) {
  check(!['Validé','Remis'].includes(x.state),'Ouvrez une nouvelle révision avant de modifier cette mise en page.');
  freeze(s,x);
  x.layout||={};
  for (const b of compose(s,x).blocks.filter(b=>b.kind==='product')) {
    x.layout[b.id]={x:b.x,y:b.y,w:b.w,h:b.h,page:b.page};
  }
  if (p.step==='page') {
    check(x.pages<200,'La limite est de 200 pages.');
    x.pages++;
  } else {
    const product=s.products.find(t=>t.id===p.block);
    const text=(x.textBlocks||[]).find(t=>t.id===p.block);
    const image=(x.imageBlocks||[]).find(t=>t.id===p.block);
    const imageSource=p.step==='image' && s.products.find(a=>a.id===p.product&&(!x.scope||x.scope==='Toutes'||a.versions.includes(x.scope)));
    const asset=imageSource && Number.isInteger(p.index) && visuals(s,imageSource)[p.index];
    const newImage=asset&&/^img-[a-f0-9-]{36}$/.test(p.block);

    check(product||text||image||newImage||(p.step==='text' && /^txt-[a-f0-9-]{36}$/.test(p.block)), 'Contenu absent.');
    if(p.step==='unplace') {
      check(product && x.products.includes(product.id),'Affectation absente.');
      x.unplaced=[...new Set([...(x.unplaced||[]),product.id])];
      if(x.useByPage) delete x.useByPage[product.id];
      delete x.layout[product.id];
    } else if (p.step==='remove') {
      if (product) {
        check(x.products.includes(product.id),'Affectation absente.');
        x.products=x.products.filter(id=>id!==product.id);
        if(x.useByPage) delete x.useByPage[product.id];
        if(x.layout) delete x.layout[product.id];
      } else if(image) x.imageBlocks=x.imageBlocks.filter(b=>b.id!==image.id);
      else x.textBlocks=x.textBlocks.filter(b=>b.id!==text.id);
    } else {
      check(['place','text','image'].includes(p.step),'Action de mise en page inconnue.');
      check(Number.isInteger(p.page)&&bounded(p.page,1,x.pages),'Page incorrecte.');
      check(bounded(p.w,6,100)&&bounded(p.h,4,100)&&bounded(p.x,0,100-p.w+0.001)&&bounded(p.y,0,100-p.h+0.001),'Le bloc doit rester dans la page.');
      const box={page:p.page,x:p.x,y:p.y,w:p.w,h:p.h};
      if(product){
        check(!x.scope||x.scope==='Toutes'||product.versions.includes(x.scope),'Produit hors assortiment.');
        if(!x.products.includes(product.id)) x.products.push(product.id);
        if(x.unplaced) x.unplaced=x.unplaced.filter(id=>id!==product.id);
        (x.useByPage||={})[product.id]=p.page;
        (x.layout||={})[product.id]=box;
      } else if(image||newImage){
        if(image)Object.assign(image,box);
        else {check((x.imageBlocks||[]).length<300,'Le support comporte déjà 300 visuels.');
          (x.imageBlocks||=[]).push({id:p.block,kind:'image',name:asset.label,image:asset.url,...(x.products.includes(imageSource.id)?{productId:imageSource.id}:{}),...box});}
      } else {
        check(short(p.text || text?.name,220),'Texte requis (220 caractères maximum).');
        const value={id:p.block,kind:'text',name:(p.text||text.name).trim(),...box};
        if(text) Object.assign(text,value);
        else {check((x.textBlocks||[]).length<300,'Le support comporte déjà 300 blocs texte.'); (x.textBlocks||=[]).push(value);}
      }
    }
  }
  x.layoutDirty=true;
  if(x.state==='En revue') x.review=true;
}
export function annotate(s,x,p,actor) {
  check(p.revision===x.revision,'Cette révision est archivée. Rouvrez le BAT actuel.',409);
  check(!['Validé','Remis'].includes(x.state),'Le BAT est clos. Ouvrez une nouvelle révision.');
  const version=pdfProofs(x).find(v=>v.revision===p.revision);
  check(version,'Déposez le PDF mis en page avant d’ouvrir les commentaires.',409);
  check(Number.isInteger(p.page)&&bounded(p.page,1,version.pages),'Page inconnue.');
  freeze(s,x);
  const list=x.comments||=[];
  if(p.step==='add'){
    const exists=list.find(c=>c.id===p.noteId);
    if(exists) {check(exists.actor===actor&&exists.text===p.text&&exists.page===p.page,'Identifiant déjà utilisé.');return false;}
    check(/^[a-f0-9-]{36}$/.test(p.noteId)&&short(p.text,1500)&&short(p.author,60)&&bounded(p.x,0,100)&&bounded(p.y,0,100),'Auteur, commentaire et position requis.');
    check(list.length<1200,'Nombre maximal de commentaires atteint.');
    list.push({id:p.noteId,revision:p.revision,page:p.page,x:p.x,y:p.y,text:p.text.trim(),author:p.author.trim(),actor,at:stamp(),resolved:false,replies:[]});
  } else {
    const c=list.find(n=>n.id===p.noteId&&n.revision===p.revision&&n.page===p.page);
    check(c,'Commentaire absent.');
    if(p.step==='reply'){
      check(short(p.author,60)&&short(p.text,1500)&&c.replies.length<100,'Saisissez un nom et une réponse (1 500 caractères maximum).');
      check(/^[a-f0-9-]{36}$/.test(p.replyId),'Identifiant de réponse incorrect.');
      if(c.replies.some(r=>r.id===p.replyId)) return false;
      c.replies.push({id:p.replyId,author:p.author.trim(),actor,text:p.text.trim(),at:stamp()});
    } else {
      check(p.step==='resolve'&&typeof p.resolved==='boolean','Action de commentaire inconnue.');
      if(c.resolved===p.resolved)return false;
      c.resolved=p.resolved;
    }
  }
  return true;
}
// A review invitation only exposes renderable proofs and threads for its one support.
export function reviewerState(s,x) {
  const proofs=pdfProofs(x), revisions=new Set(proofs.map(p=>p.revision));
  return {op:{id:s.op.id,title:s.op.title,closed:!!s.op.closed},supports:[{
    id:x.id,name:x.name,state:x.state,revision:x.revision,pages:x.pages,review:x.review,
    commercialVersions:commercialVersions(s,x),
    comments:(x.comments||[]).filter(c=>revisions.has(c.revision)),proofs
  }]};
}
