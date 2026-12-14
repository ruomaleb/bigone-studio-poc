import {sourceCatalogue,productFamily,isDigitalCatalogue,productionSupportName} from '../server/catalogue.mjs?v=20261129.9';
import {mountProof,proofBytes} from './proof-file.mjs?v=20261129.5';
import {compose,pdfProofs,photo,visuals,canDerivePosters,posterOffers,compositionBlocker} from '../server/edition.mjs?v=20261214.1';
import {esc,euros,btn,link,route,priorityNames} from './views.mjs?v=20261214.4';
import {productionLabels,productionRoute,productionStage,hasApprovedPdf,timeline,versionContext,briefDetails,briefDownload,stageContent,reviewActions} from './production-steps.mjs?v=20261214.4';

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const round=v=>Math.round(v*100)/100;
const action=(name,label,attrs='')=>'<button type="button" class="ed-btn" data-ed="'+name+'" '+attrs+'>'+esc(label)+'</button>';
const option=(v,label,active)=>'<option value="'+esc(v)+'" '+(String(v)===String(active)?'selected':'')+'>'+esc(label)+'</option>';
const field=(label,html)=>'<label class="ed-field">'+esc(label)+html+'</label>';
const rect=b=>'left:'+b.x+'%;top:'+b.y+'%;width:'+b.w+'%;height:'+b.h+'%';
const time=t=>new Date(t).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const norm=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function pageLabel(source,i){return source?.pages?.[i-1]?.label || 'Page '+i;}
// Preserve a deliberate drop or manual coordinates. For a transfer without
// coordinates, prefer a free slot at the same size without moving other blocks.
function freeSlot(v,box) {
  const others=v.plan.blocks.filter(b=>b.page===box.page&&b.id!==box.block&&b.kind==='product');
  const {w,h}=box;
  const free=(x,y)=>!others.some(b=>x<b.x+b.w && b.x<x+w && y<b.y+b.h && b.y<y+h);
  if(free(box.x,box.y))return box;
  const coords=(key,size,start)=>[...new Set([start,...others.map(b=>round(b[key]+b[size]+2))])].sort((a,b)=>a-b);
  const xs=coords('x','w',4),ys=coords('y','h',7);
  for(const y of ys){
    if(y+h>100)break;
    for(const x of xs){
      if(x+w>100)break;
      if(free(x,y))return {...box,x,y};
    }
  }
  return null;
}
function properties(v,block) {
  if(!block||v.locked)return '';
  const {s,x,plan}=v,product=block.kind==='product';
  const linked=s.supports.filter(t=>t.posterSource?.mode==='sync' && t.posterSource.id===x.id &&
    t.posterSource.page===block.page && t.posterSource.products.includes(block.id));
  const orphan=block.kind==='image' && block.productId && !x.products.includes(block.productId);
  const removeProduct='<div class="ed-affect-actions">'+
    action('unplace','À replacer','title="Renvoyer le produit au chutier en conservant son affectation"')+
    '<small>Conserve la coche du support et libère la place.</small>'+
    '<details><summary>Retirer du support</summary><p>Cette action décoche le produit dans la matrice pour ce support.'+
    (x.posterSource?.mode==='sync'?' Le suivi de cette référence sera interrompu.':'')+'</p>'+
    action('remove','Confirmer le retrait')+'</details></div>';
  return '<form class="ed-properties" data-edform="box"><div class="ed-prop-head"><h3>Bloc sélectionné</h3>'+
    action('clear','×','aria-label="Fermer les propriétés du bloc"')+'</div><p>'+esc(block.name)+'</p>'+
    (orphan?'<p class="ed-orphan">Ce visuel correspond à un produit retiré du support.</p>':'')+
    (block.kind==='text'?field('Texte','<input name="text" required maxlength="220" value="'+esc(block.name)+'">'):'')+
    (plan.pages>1?field('Page du bloc','<select name="page">'+Array.from({length:plan.pages},(_,i)=>option(i+1,'Page '+(i+1),block.page)).join('')+'</select>'):'')+
    '<div class="ed-coords">'+[['x','Gauche'],['y','Haut'],['w','Largeur'],['h','Hauteur']].map(([k,l])=>field(l+' (%)','<input type="number" step="0.01" min="0" max="100" required name="'+k+'" value="'+round(block[k])+'">')).join('')+'</div><button class="ed-btn">Appliquer</button>'+
    (linked.length?'<p class="ed-orphan">Si le produit quitte la page, les affiches synchronisées seront actualisées.</p>':'')+
    (product?removeProduct:action('remove','Retirer de la page'))+'</form>';
}
function placementNotice(v,issue) {
  const {x,mode,reviewer}=v;
  if(mode==='bat'&&v.plan?.revision===x.revision&&!issue&&(x.review||x.needsNewProof))return '<div class="ed-review-message" role="status">Cette épreuve doit être revue. La validation est suspendue.</div>';
  if(!issue||reviewer)return '';
  const orphan=x.imageBlocks?.find(b=>b.productId&&!x.products.includes(b.productId));
  const fix=mode!=='fer'?link(productionRoute(x,'fer',orphan?.page||1),'Revoir la composition','quiet'):
    x.unplaced?.length?action('pending','Voir les produits à replacer'):
    orphan?link(productionRoute(x,'fer',orphan.page),'Visuel en page '+orphan.page,'quiet'):
    x.awaitingReplacement&&!v.locked&&!x.syncConflict?btn('allowEmpty','Confirmer un support sans produit',x.id,'ed-btn'):'';
  return '<div class="ed-review-message ed-blockage" role="status"><span><strong>Brief et BAT bloqués.</strong> '+esc(issue)+'</span>'+fix+'</div>';
}
function visual(plan,source,n,selected,mini=false,editable=false) {
  const art=(plan.mode==='catalogue' || (plan.coverPages||source?.coverPages||[]).includes(n)) && source?.pages?.[n-1]?.image;
  const blocks=plan.blocks.filter(b=>b.page===n);
  if(plan.mode==='file')return mini?'<span class="ed-file-mini" data-thumbnail="'+n+'">PDF</span>':'<div class="ed-file-layer" role="status">Chargement du PDF…</div>';
  const contents=blocks.map(b=>{
    const picked=b.id===selected && !mini;
    return '<div class="ed-block ed-'+(b.kind==='text'?'text':b.kind==='image'?'image':'offer')+(picked?' picked':'')+'" style="'+rect(b)+'" data-block="'+esc(b.id)+'" '+(editable?'role="button" tabindex="0" aria-label="'+esc(b.name)+' · déplacer le bloc"':'')+'>'+
      (b.kind==='image'?'<img draggable="false" src="'+esc(b.image)+'" alt="'+esc(b.name)+'">':b.kind==='text'?'<strong>'+esc(b.name)+'</strong>':(b.image?'<img draggable="false" src="'+esc(b.image)+'" alt="">':'')+'<b>'+esc(b.name)+'</b><em>'+esc(euros(b.price))+'</em>')+
      (picked?'<span class="ed-grip" title="Redimensionner le bloc"></span>':'')+'</div>';
  }).join('');
  return (art?'<img class="ed-art" draggable="false" src="'+esc(art)+'" alt="'+(mini?'':esc(pageLabel(source,n)))+'">':'')+contents;
}
export function editorController({context,save,api,notify,render}) {
  let selection='', filter='',rayon='',presence='',category='',bank='products', note='',reply='',author='',anchor=null,activeThread='',filterNotes='all',busy=false,drag=null,last='',invite='',draftId='',replyId='',zoom=1;
  try{author=localStorage.getItem('studio.bat.signature')||'';}catch{}
  function current(){
    const ctx=context(),q=new URLSearchParams(location.hash.split('?')[1]),reviewer=ctx?.role==='relecteur';
    const stage=q.get('atelier');
    if(!ctx||(!reviewer&&!['suivi','brief'].includes(stage)&&!Object.hasOwn(productionLabels,stage)))return null;
    const s=ctx.state,x=reviewer?s.supports[0]:s.supports?.find(y=>y.id===q.get('id'));
    if(!x)return null;
    const requested=stage==='suivi'?productionStage(s,x):stage;
    const mode=reviewer || requested==='brief' || (requested==='validation'&&!hasApprovedPdf(s,x)) ? 'bat' : requested;
    const proofs=mode==='bat'?pdfProofs(x):[];
    const plan=mode==='bat'?(proofs.find(p=>p.revision===Number(q.get('revision')))||proofs.at(-1)):
      ['fer','apercu'].includes(mode)?compose(s,x):null;
    const page=clamp(Math.trunc(Number(q.get('page')))||1,1,plan?.pages||1);
    const rev=mode==='bat'?plan?.revision:x.revision;
    return {s,x,mode,plan,page,rev,reviewer,showBrief:stage==='brief'||q.get('brief')==='1',
      locked:mode==='apercu'||!!s.op.closed||['Validé','Remis'].includes(x.state)||rev!==x.revision};
  }
  const url=(v,mode,page,revision)=>productionRoute(v.x,mode,page,revision);
  function panel(v) {
    const {s,x,page,plan,reviewer,locked,rev}=v;
    if(v.mode==='fer'){
      const eligible=s.products.filter(p=>!x.scope||x.scope==='Toutes'||p.versions.includes(x.scope));
      const depts=[...new Set(eligible.map(p=>p.rayon||'Sans rayon'))].sort();
      const families=[...new Set(eligible.filter(p=>!rayon||p.rayon===rayon).map(p=>productFamily(s,p)))].sort();
      const selected=plan.blocks.find(b=>b.id===selection&&b.page===page);
      const assigned=new Set(x.products), placements=new Map(plan.blocks.filter(b=>b.kind==='product').map(b=>[b.id,b.page]));
      const kind=p=>!assigned.has(p.id)?'outside':placements.has(p.id)?'placed':'pending';
      const products=eligible.filter(p=>(!rayon||(p.rayon||'Sans rayon')===rayon)&&(!category||productFamily(s,p)===category)&&
        (bank==='images'||!presence||kind(p)===presence)&&norm([p.name,p.ref,p.id,p.rayon].join(' ')).includes(norm(filter)));
      const rank={star:0,top:1,standard:2};
      products.sort((a,b)=>Number(kind(b)==='pending')-Number(kind(a)==='pending')||(rank[a.priority]??2)-(rank[b.priority]??2));
      const origin=x.posterSource?.mode==='sync'?x.posterSource:null;
      const parent=origin&&s.supports.find(y=>y.id===origin.id);
      const sourceIds=parent?new Set(posterOffers(s,parent,origin.page).map(b=>b.id)):null;
      function productItem(p) {
        const image=photo(s,p), status=kind(p), outside=status==='outside', pending=status==='pending';
        const limited=outside && origin && (!sourceIds?.has(p.id)||(!origin.products.includes(p.id)&&origin.products.length>=3));
        const disabled=locked||limited;
        const caption=pending?'À replacer':outside?'Hors support':'Page '+placements.get(p.id);
        const title=(outside?'Affecter et placer ':pending?'Replacer ':'Placer ')+p.name+' sur la page '+page;
        const info=[euros(p.price),p.priority&&p.priority!=='standard'?priorityNames[p.priority]:'',limited?'Hors sélection synchronisée':caption].filter(Boolean).join(' · ');
        return '<div class="ed-item" data-presence="'+status+'" draggable="'+!disabled+'" data-from="'+esc(p.id)+'">'+
          (image?'<img draggable="false" src="'+esc(image)+'" alt="">':'<span class="ed-icon">◇</span>')+
          '<div><b>'+esc(p.name)+'</b><small>'+esc(info)+'</small></div>'+
          (disabled?'':action('place',outside?'Affecter':'+','data-product="'+esc(p.id)+'" title="'+esc(title)+'" aria-label="'+esc(title)+'"'))+'</div>';
      }
      function imageBin() {
        const assets=[],seen=new Set();
        for(const p of products)visuals(s,p).forEach((a,i)=>{if(!seen.has(a.url)){seen.add(a.url);assets.push({...a,product:p.id,index:i});}});
        return '<div class="ed-count">'+assets.length+' visuels · Un visuel seul ne coche pas le produit.</div><div class="ed-bin">'+assets.map(a=>'<div class="ed-item" draggable="'+!locked+'" data-from="'+esc(a.product)+'" data-index="'+a.index+'"><img draggable="false" src="'+esc(a.url)+'" alt=""><div><b>'+esc(a.label)+'</b></div>'+(locked?'':action('image','+','data-product="'+esc(a.product)+'" data-index="'+a.index+'" aria-label="Placer le visuel '+esc(a.label)+'"'))+'</div>').join('')+'</div>';
      }
      const filterSelect=(key,label,options)=>'<select aria-label="'+label+'" data-filter="'+key+'">'+options+'</select>';
      const list=bank==='products'?products.map(productItem).join(''):'';
      return properties(v,selected)+'<div class="ed-prop-head"><h3>Chutier</h3>'+
        link(route('supports',{vue:'matrice',support:x.id}),'Matrice','quiet')+'</div>'+
        '<div class="ed-bank-switch">'+[['products','Produits'],['images','Visuels']].map(([k,l])=>action('bank',l,'aria-pressed="'+(bank===k)+'" data-bank="'+k+'"')).join('')+'</div>'+
        '<div class="ed-filters"><input type="search" data-filter="search" aria-label="Rechercher un produit" value="'+esc(filter)+'" placeholder="Nom ou référence">'+
        filterSelect('rayon','Rayon',option('','Tous les rayons',rayon)+depts.map(d=>option(d,d,rayon)).join(''))+
        filterSelect('category','Famille',option('','Toutes les familles',category)+families.map(d=>option(d,d,category)).join(''))+
        (bank==='images'?'':filterSelect('presence','Affectation',[['','Tous les produits'],['pending','À replacer'],['placed','Placés'],['outside','Hors support']].map(([k,l])=>option(k,l,presence)).join('')))+
        '</div>'+(bank==='images'?imageBin():
          '<div class="ed-count" role="status">'+products.length+' produit'+(products.length>1?'s':'')+
          (!locked&&products.some(p=>kind(p)==='outside')?' · Affecter coche le produit dans la matrice.':!locked&&products.length?' · Glissez un produit sur la page.':'')+'</div>'+
          '<div class="ed-bin">'+(list||'<p>Aucun produit pour ces filtres.</p>')+'</div>')+
        (!locked?action('text','Ajouter un bloc texte'):'');
    }
    const threads=(x.comments||[]).filter(c=>c.revision===rev&&c.page===page);
    const filtered=threads.filter(c=>filterNotes==='all'||(filterNotes==='done')===c.resolved);
    const signed=field('Signature','<input name="author" data-draft="author" maxlength="60" value="'+esc(author)+'" placeholder="Votre nom" required>');
    const count=threads.filter(c=>!c.resolved).length;
    return '<h3>Commentaires <small>Page '+page+'</small></h3>'+
      (!locked?'<form data-edform="note">'+signed+field('Correction demandée','<textarea data-draft="note" name="note" maxlength="1500" rows="3" required placeholder="Décrivez la correction à apporter…">'+esc(note)+'</textarea>')+
      '<div class="ed-anchor-label">'+(anchor?'Repère positionné sur la page':'Cliquez sur la page pour positionner le repère.')+'</div><button class="ed-btn ed-primary">'+(anchor?'Publier le commentaire':'Commenter la page')+'</button></form>':'')+
      (threads.length?'<div class="ed-count"><select data-filter="notes" aria-label="Afficher">'+[['all','Tous les commentaires ('+threads.length+')'],['open','À corriger ('+count+')'],['done','Résolus ('+(threads.length-count)+')']].map(([v,l])=>option(v,l,filterNotes)).join('')+'</select></div>':'')+
      '<div class="ed-threads">'+filtered.map(c=>{
        const active=c.id===activeThread;
        return '<article class="ed-thread '+(active?'active':'')+'" data-thread="'+esc(c.id)+'"><button class="ed-thread-head" data-ed="focus" data-id="'+esc(c.id)+'"><b>'+((x.comments||[]).indexOf(c)+1)+' · '+esc(c.author)+'</b><span>'+ (c.resolved?'Résolu':'À corriger')+'</span></button><small>'+esc(time(c.at))+' · '+esc(c.actor)+'</small><p>'+esc(c.text)+'</p>'+
          c.replies.map(r=>'<div class="ed-response"><b>'+esc(r.author)+'</b> <small>'+esc(time(r.at))+'</small><p>'+esc(r.text)+'</p></div>').join('')+
          (!locked?'<div class="ed-thread-actions">'+action('reply','Répondre','data-id="'+esc(c.id)+'"')+(reviewer?'':action('resolve',c.resolved?'Rouvrir':'Marquer résolu','data-id="'+esc(c.id)+'"'))+'</div>':'')+
          (!locked&&active?'<form data-edform="reply">'+field('Réponse','<textarea name="response" data-draft="reply" required maxlength="1500">'+esc(reply)+'</textarea>')+'<button class="ed-btn">Publier la réponse</button></form>':'')+'</article>';
      }).join('')+(filtered.length?'':threads.length?'<p>Aucun commentaire dans cette sélection.</p>':'<p>Aucun commentaire sur cette page.</p>')+'</div>';
  }
  function html(v) {
    const {x,s,mode,plan,page,reviewer,rev,locked}=v;
    const id=[context().workspace,x.id,mode,page,rev].join('/');
    if(id!==last){filterNotes='all';if(mode==='fer'){
      const ids=new Set(plan.blocks.filter(b=>b.page===page&&b.kind==='product').map(b=>b.id));
      const rayons=[...new Set(s.products.filter(p=>ids.has(p.id)).map(p=>p.rayon||'Sans rayon'))];
      rayon=rayons.length===1&&!x.unplaced?.length?rayons[0]:'';category='';filter='';presence='';
    }selection='';note='';reply='';anchor=null;activeThread='';invite='';draftId='';replyId='';last=id;}
    const source=sourceCatalogue(s,x), editing=mode==='fer', preview=mode==='apercu';
    const versions=mode==='bat'?pdfProofs(x):[];
    const versionProof=mode==='validation'?pdfProofs(x).at(-1):plan;
    const threads=(x.comments||[]).filter(c=>c.revision===rev);
    const pins=editing||preview?'':threads.filter(c=>c.page===page).map(c=>'<button class="ed-pin '+(c.resolved?'resolved ':'')+(activeThread===c.id?'active':'')+'" style="left:'+c.x+'%;top:'+c.y+'%" data-ed="focus" data-id="'+esc(c.id)+'" aria-label="Commentaire '+((x.comments||[]).indexOf(c)+1)+'">'+((x.comments||[]).indexOf(c)+1)+'</button>').join('');
    const archive=mode==='bat' && plan && plan.revision!==x.revision;
    const brief=mode==='bat'?briefDetails(v,action):'';
    const correction=mode==='bat' && !reviewer && x.state==='En corrections' && x.history?.findLast(h=>h.decision==='En corrections')?.comment;
    const issue=compositionBlocker(x);
    const sourceMode=x.posterSource?.mode==='sync'?'Synchronisation active':'Copie initiale indépendante';
    const posters=editing && !s.op.closed && canDerivePosters(s,x) && posterOffers(s,x,page).length ?
      btn('derive-posters','Décliner en affiches A1',x.id+'|'+page,'ed-btn') : '';
    const previewLink=editing && (source || isDigitalCatalogue(x) || x.pages>1)
      ? link(url(v,'apercu',page),productionLabels.apercu,'quiet'):'';
    const toolbar=editing?posters+
      (!s.op.closed&&x.products.length&&!x.syncConflict?btn('creative-selection','Exporter pour Creative',x.id,'ed-btn'):'')+
      (!locked?action('brief',x.layoutBrief?'Actualiser le brief':'Transmettre le brief',issue?'disabled':''):''):
      preview?link(url(v,'fer',page),'Revenir à la composition','quiet'):mode==='bat'?reviewActions(v,action):'';
    const status=archive?'BAT '+plan.round+' archivé':x.state==='En revue'&&!pdfProofs(x).length?'Sans BAT':x.state;
    const back=reviewer?'<small>Accès relecteur</small>':link(route('production',{id:x.id,page}),'← Dossier du support','quiet');
    const header='<header class="ed-header"><div class="ed-heading">'+
      '<div class="ed-context">'+back+'<span>'+esc(s.op.title)+'</span></div>'+
      '<h1>'+esc(productionSupportName(s,x))+'</h1>'+
      '<div class="ed-context"><span class="ed-version-context">'+esc(versionContext(s,x,versionProof))+'</span><span>'+esc(status)+'</span></div>'+
      (!reviewer&&x.posterSource?'<div class="ed-source-mode">'+link(route('production',{id:x.posterSource.id,atelier:'fer',page:x.posterSource.page}),'Catalogue · page '+x.posterSource.page,'quiet')+
        '<span>'+sourceMode+'</span>'+(x.posterSource.mode==='sync'&&!s.op.closed&&editing?btn('detachPoster','Dissocier',x.id,'ed-btn'):'')+'</div>':'')+
      '</div>'+(toolbar?'<div class="ed-tools">'+toolbar+'</div>':'')+'</header>';
    const heading='<section class="ed-work'+(x.posterSource?' ed-poster':'')+'" aria-label="'+productionLabels[mode]+'">'+
      header+(!reviewer?timeline(v):'')+placementNotice(v,issue);
    if(!plan)return heading+stageContent(v,source)+brief+'</section>';
    const turn=(target,text,label)=>target>0&&target<=plan.pages?
      '<a class="ed-btn" aria-label="'+label+'" href="'+esc(url(v,mode,target,editing?null:rev))+'">'+text+'</a>':'';
    const pageTitle=mode==='bat'?plan.attachment.name:pageLabel(source,page);
    const openNotes=threads.filter(c=>!c.resolved).length;
    const footer=mode==='bat'?
      '<span>BAT '+plan.round+' · '+(locked?'Lecture seule':openNotes?openNotes+' à corriger':'Aucune correction en attente')+'</span>'+
      (!reviewer?action('download-pdf','Télécharger le PDF'):''):
      previewLink+(source?.pdf&&source.pages?.[page-1]?' <a href="'+esc(source.pdf)+'#page='+page+'" target="_blank" rel="noopener">PDF de référence ↗</a>':'');
    return heading+brief+
      (correction?'<div class="ed-review-message">Nouvelle version demandée · '+esc(correction)+'</div>':'')+
      (invite?'<div class="ed-share">'+field('Lien de relecture de ce support','<input readonly data-invite value="'+esc(invite)+'">')+action('copy','Copier le lien')+'</div>':'')+
      '<div class="ed-desk'+(preview?' ed-preview':'')+'"><aside class="ed-pages"><h3>Pages</h3><nav aria-label="Pages du support">'+Array.from({length:plan.pages},(_,i)=>{const n=i+1;return '<a class="ed-thumb" href="'+esc(url(v,mode,n,editing?null:rev))+'" '+(n===page?'aria-current="page"':'')+' aria-label="Page '+n+' · '+esc(pageLabel(source,n))+'"><span class="ed-mini" aria-hidden="true">'+visual(plan,source,n,'',true)+'</span><b>'+String(n).padStart(2,'0')+'</b><small>'+esc(pageLabel(source,n))+'</small>'+(mode==='bat'&&threads.some(c=>c.page===n&&!c.resolved)?'<span class="ed-note-count">'+threads.filter(c=>c.page===n&&!c.resolved).length+' à corriger</span>':'')+'</a>'}).join('')+'</nav>'+(editing&&!locked?action('page','Ajouter une page','aria-label="Ajouter une page"'):'')+'</aside>'+
      '<section class="ed-stage"><div class="ed-stagebar"><div class="ed-pager">'+
      turn(page-1,'‹','Page précédente')+'<strong>Page '+page+' <small>/ '+plan.pages+'</small></strong>'+turn(page+1,'›','Page suivante')+'</div>'+
      '<span title="'+esc(pageTitle)+'">'+esc(pageTitle)+'</span>'+
      (mode==='bat'?'<select aria-label="Version du BAT" data-filter="revision">'+versions.map(p=>option(p.revision,'BAT '+p.round,rev)).join('')+'</select>':'')+
      '<div class="ed-zoom">'+action('zoom-out','−','aria-label="Réduire le zoom"')+action('fit',Math.round(zoom*100)+' %','aria-label="Ajuster à la page"')+action('zoom-in','+','aria-label="Agrandir le zoom"')+'</div>'+StudioNavigation.focusButton()+'</div>'+
      '<div class="ed-board" style="--ed-zoom:'+zoom+'"><div class="ed-paper '+(editing?'editing':preview?'previewing':'reviewing')+'" aria-label="Page de travail '+page+'" tabindex="0">'+visual(plan,source,page,editing?selection:'',false,editing&&!locked)+pins+
      (anchor&&mode==='bat'?'<span class="ed-pin draft" style="left:'+anchor.x+'%;top:'+anchor.y+'%">+</span>':'')+'</div></div>'+
      (footer?'<footer>'+footer+'</footer>':'')+'</section>'+
      (preview?'':'<aside class="ed-side">'+panel(v)+'</aside>')+'</div></section>';
  }
  function mounted(v){
    const thumb=document.querySelector('.ed-thumb[aria-current]');
    if(thumb){
      const rail=thumb.parentElement, box=thumb.getBoundingClientRect();
      // Keep direct links to late pages visible without moving the whole window.
      for(const scroll of [rail,rail.parentElement]){
        const bounds=scroll.getBoundingClientRect();
        if(scroll.scrollWidth>scroll.clientWidth && box.right>bounds.right)scroll.scrollLeft+=box.right-bounds.right;
        if(scroll.scrollHeight>scroll.clientHeight && box.bottom>bounds.bottom)scroll.scrollTop+=box.bottom-bounds.bottom;
      }
    }
    if(v.plan?.mode==='file')mountProof(v.plan,v.page,document.querySelector('.ed-paper'),api);
  }
  function redraw(){const root=document.querySelector('.ed-work'),v=current();if(root&&v){const scrollers=['.ed-pages','.ed-bin','.ed-side'];const pos=scrollers.map(q=>root.querySelector(q)?.scrollTop||0);root.outerHTML=html(v);mounted(v);scrollers.forEach((q,i)=>{const el=document.querySelector(q);if(el)el.scrollTop=pos[i];});}}
  function showPanel(){const el=document.querySelector('.ed-side'),v=current();if(v&&el)el.innerHTML=panel(v);}
  function payload(b){return {block:b.id,x:b.x,y:b.y,w:b.w,h:b.h,page:b.page,...(b.kind==='text'?{text:b.name}:{})};}
  async function write(v,action,values) {
    if(busy) return false;
    busy=true;
    try {await save(action,{id:v.x.id,...values},false);return true;}
    catch(e){notify(e.message);redraw();return false;}
    finally{busy=false;}
  }
  function point(e,element){const b=element.getBoundingClientRect();return {x:round(clamp((e.clientX-b.left)*100/b.width,0,100)),y:round(clamp((e.clientY-b.top)*100/b.height,0,100))};}
  async function place(v,id,pos,page=v.page){
    if(v.locked)return;
    const prior=v.plan.blocks.find(b=>b.id===id);
    const w=prior?.w||40,h=prior?.h||27;
    const initial={block:id,step:'place',page,w:round(w),h:round(h),x:round(clamp(pos?.x??prior?.x??4,0,100-round(w))),y:round(clamp(pos?.y??prior?.y??7,0,100-round(h)))};
    const box=pos?initial:freeSlot(v,initial);
    if(!box){notify('Pas de place libre pour ce bloc. Redimensionnez un produit ou faites-le glisser à l’emplacement voulu.');return;}
    if(await write(v,'layout',box)) {
      selection=id;redraw();
      notify(v.x.products.includes(id)?'Placement enregistré sur la page '+page+'.':'Produit coché dans la matrice et placé en page '+page+'.');
    }
  }
  async function placeImage(v,product,index,pos,page=v.page){
    const block='img-'+crypto.randomUUID();
    if(await write(v,'layout',{step:'image',block,product,index,page,x:Math.min(pos.x,65),y:Math.min(pos.y,76),w:35,h:24})){selection=block;redraw();notify('Visuel placé sur la page '+page+'.');}
  }
  document.addEventListener('keydown',e=>{
    const el=e.target.closest('.ed-paper [data-block]'),v=current();if(!el||!v||v.locked||v.mode!=='fer')return;
    if(e.key==='Enter'||e.key===' '){e.preventDefault();selection=el.dataset.block;redraw();document.querySelector('.ed-properties input')?.focus();}
  });
  document.addEventListener('input',e=>{
    if(e.target.dataset.draft){const k=e.target.dataset.draft;if(k==='author'){author=e.target.value;try{localStorage.setItem('studio.bat.signature',author);}catch{}}if(k==='note')note=e.target.value;if(k==='reply')reply=e.target.value;}
    if(e.target.dataset.filter==='search'){filter=e.target.value;const cursor=e.target.selectionStart;showPanel();const search=document.querySelector('[data-filter="search"]');search.focus();search.setSelectionRange(cursor,cursor);}
  });
  document.addEventListener('change',e=>{const v=current(),k=e.target.dataset.filter;if(!v||!k)return;
    if(k==='revision'){location.hash=url(v,'bat',v.page,e.target.value);return;}
    if(k==='presence')presence=e.target.value;if(k==='rayon'){rayon=e.target.value;category='';}if(k==='category')category=e.target.value;if(k==='notes')filterNotes=e.target.value;if(k!=='search')showPanel();
  });
  document.addEventListener('dragstart',e=>{const t=e.target.closest('[data-from]');if(!t||!t.draggable)return;e.dataTransfer.setData('application/x-studio-product',t.dataset.from);if(t.dataset.index!==undefined)e.dataTransfer.setData('application/x-studio-media',t.dataset.index);e.dataTransfer.effectAllowed='move';});
  document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('application/x-studio-product')&&e.target.closest('.ed-paper,.ed-thumb')){e.preventDefault();e.dataTransfer.dropEffect='move';}});
  document.addEventListener('drop',async e=>{
    const v=current(),t=e.target.closest('.ed-paper,.ed-thumb'),id=e.dataTransfer.getData('application/x-studio-product');
    if(!v||v.locked||v.mode!=='fer'||!t||!id)return;
    e.preventDefault();
    const dest=t.matches('.ed-thumb')?Number(new URLSearchParams(t.hash.split('?')[1]).get('page')):v.page;
    const pos=t.matches('.ed-paper')?point(e,t):null;
    if(e.dataTransfer.types.includes('application/x-studio-media'))await placeImage(v,id,Number(e.dataTransfer.getData('application/x-studio-media')),pos||{x:5,y:6},dest);
    else await place(v,id,pos,dest);
  });
  document.addEventListener('pointerdown',e=>{
    const v=current(),paper=e.target.closest('.ed-paper');if(!v||!paper||v.locked||e.target.closest('[data-ed]')||e.button!==0)return;
    const pt=point(e,paper);
    if(v.mode==='bat'){if(v.plan.mode==='file' && paper.dataset.proofReady!=='true'){notify('Attendez le chargement de la page pour y poser un repère.');return;}anchor=pt;redraw();document.querySelector('[data-draft="note"]')?.focus({preventScroll:true});return;}
    const el=e.target.closest('[data-block]');if(!el){selection='';redraw();return;}
    const b=v.plan.blocks.find(b=>b.id===el.dataset.block);if(!b)return;
    e.preventDefault();selection=b.id;drag={id:e.pointerId,b,pt,el,paper,resize:!!e.target.closest('.ed-grip'),v,box:{...b}};
    el.setPointerCapture(e.pointerId);el.classList.add('picked');
  });
  document.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {b,pt,paper,el,resize}=drag,p=point(e,paper),dx=p.x-pt.x,dy=p.y-pt.y;
    drag.box=resize?{...b,w:round(clamp(b.w+dx,6,100-b.x)),h:round(clamp(b.h+dy,4,100-b.y))}:{...b,x:round(clamp(b.x+dx,0,100-b.w)),y:round(clamp(b.y+dy,0,100-b.h))};
    el.setAttribute('style',rect(drag.box));
  });
  document.addEventListener('pointercancel',()=>{if(drag){drag=null;redraw();}});
  document.addEventListener('pointerup',async e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;
    const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ed-thumb');
    if(dest){const page=Number(new URLSearchParams(dest.hash.split('?')[1]).get('page'));
      if(page!==d.v.page){
        const values={...payload(d.b),page};
        const box=d.b.kind==='product'?freeSlot(d.v,values):values;
        if(!box){notify('Pas de place libre sur cette page. Choisissez un autre emplacement.');redraw();return;}
        if(await write(d.v,'layout',{step:'place',...box}))location.hash=url(d.v,'fer',page);
        return;
      }}
    if(['x','y','w','h'].some(k=>Math.abs(d.box[k]-d.b[k])>.04))await write(d.v,'layout',{step:'place',...payload(d.box)});
    redraw();
    document.querySelector('.ed-side')?.scrollTo(0,0);
  });
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-ed]'),v=current();if(!b||!v)return;
    const k=b.dataset.ed,id=b.dataset.id;
    try{
      if(['zoom-in','zoom-out','fit'].includes(k)){zoom=k==='fit'?1:clamp(zoom+(k==='zoom-in'?0.25:-0.25),.5,2.5);redraw();return;}
      if(k==='bank'){bank=b.dataset.bank;showPanel();return;}
      if(k==='clear'){selection='';redraw();return;}
      if(k==='pending'){
        selection='';bank='products';presence='pending';rayon='';category='';filter='';redraw();
        const side=document.querySelector('.ed-side');
        side.scrollTop=0;side.querySelector('.ed-bin').scrollTop=0;
        (side.querySelector('[data-ed="place"]')||side.querySelector('[data-filter="presence"]')).focus();
        return;
      }
      if(k==='image')return await placeImage(v,b.dataset.product,Number(b.dataset.index),{x:5,y:6});
      if(k==='place')return await place(v,b.dataset.product);
      if(k==='page'){if(await write(v,'layout',{step:'page'}))location.hash=url(v,'fer',v.x.pages+1);return;}
      if(k==='text'){const block='txt-'+crypto.randomUUID();if(await write(v,'layout',{step:'text',block,text:'Votre texte',page:v.page,x:8,y:8,w:55,h:12})){selection=block;redraw();const input=document.querySelector('.ed-properties input[name="text"]');input?.focus();input?.select();}return;}
      if(k==='remove'||k==='unplace'){
        const block=v.plan.blocks.find(row=>row.id===selection);
        if(!block||v.locked)return;
        if(await write(v,'layout',{step:k,block:selection})){
          if(k==='unplace'){
            bank='products';presence='pending';rayon='';category='';filter='';
            notify('Produit à replacer. Son affectation est conservée.');
          }else if(block.kind==='product')notify('Produit retiré de ce support dans la matrice.');
          selection='';redraw();
          document.querySelector('.ed-side')?.scrollTo(0,0);
          document.querySelector('.ed-bin')?.scrollTo(0,0);
        }
        return;
      }
      if(k==='brief'){
        if(await write(v,'submitBrief',{})){notify('Le brief est disponible dans le dossier.');location.hash=url(v,'bat',1)+'&brief=1';}return;
      }
      if(k==='download-brief'){briefDownload(v.s,v.x);return;}
      if(k==='download-pdf'){
        const plan=v.plan || pdfProofs(v.x).at(-1);
        const file=await api('/file',{id:plan.attachment.id});
        const href=URL.createObjectURL(new Blob([proofBytes(file.content)],{type:file.mime}));
        const a=document.createElement('a');a.href=href;a.download=file.name;a.click();
        setTimeout(()=>URL.revokeObjectURL(href),2000);return;
      }
      if(k==='focus'||k==='reply'){if(k==='focus')filterNotes='all';activeThread=id;reply='';replyId='';redraw();const card=[...document.querySelectorAll('.ed-thread')].find(el=>el.dataset.thread===id);if(k==='reply')card?.querySelector('textarea')?.focus();else card?.scrollIntoView({block:'nearest'});return;}
      if(k==='resolve'){const c=v.x.comments.find(c=>c.id===id);if(await write(v,'annotation',{step:'resolve',noteId:id,page:v.page,revision:v.rev,resolved:!c.resolved}))redraw();return;}
      if(k==='invite'){const res=await api('/review-invite',{id:v.x.id});const u=new URL(location.href);u.search=new URLSearchParams({op:v.s.op.id,relecture:v.x.id});u.hash='acces='+res.key;invite=u.href;redraw();document.querySelector('[data-invite]')?.select();return;}
      if(k==='copy'){await navigator.clipboard.writeText(invite);notify('Lien de relecture copié.');}
    }catch(err){notify(err.message);}
  });
  document.addEventListener('submit',async e=>{
    const form=e.target.closest('[data-edform]'),v=current();if(!form||!v)return;e.preventDefault();
    const data=new FormData(form),type=form.dataset.edform;
    if(type==='box'){const b=v.plan.blocks.find(b=>b.id===selection);if(!b)return;let values=payload(b);
      for(const k of ['x','y','w','h'])values[k]=Number(data.get(k));
      if(data.has('text'))values.text=data.get('text');
      if(data.has('page'))values.page=Number(data.get('page'));
      if(values.page!==v.page && b.kind==='product' && values.x===round(b.x) && values.y===round(b.y)){
        values=freeSlot(v,values);
        if(!values){notify('Pas de place libre sur cette page. Choisissez un autre emplacement.');return;}
      }
      if(await write(v,'layout',{step:'place',...values})){
        if(values.page!==v.page)location.hash=url(v,'fer',values.page);
        else redraw();
      }
      return;}
    if(type==='note' && document.querySelector('.ed-paper')?.dataset.proofReady!=='true'){notify('Attendez l’affichage du PDF pour commenter.');return;}
    if(!author.trim()){notify('Indiquez votre signature.');document.querySelector('[data-draft="author"]')?.focus();return;}
    const add=type==='note',sent=await write(v,'annotation',{step:add?'add':'reply',page:v.page,revision:v.rev,author:author.trim(),text:(add?note:reply).trim(),noteId:add?(draftId||=crypto.randomUUID()):activeThread,...(add?(anchor||{x:50,y:50}):{replyId:replyId||=crypto.randomUUID()})});
    if(sent){if(add){activeThread=draftId;note='';anchor=null;draftId='';}else {reply='';replyId='';}redraw();notify('Commentaire enregistré.');}
  });
  return {current,html,mounted,redraw,canRefresh:()=>!busy&&!drag&&!document.activeElement?.closest('.ed-side form,.ed-share')};
}
