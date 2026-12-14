import {esc,euros,link,route} from './views.mjs?v=20261214.4';
import {briefOutdated,nextRound,pdfProofs,commercialVersions,compositionBlocker} from '../server/edition.mjs?v=20261214.1';
import {productionSupportName} from '../server/catalogue.mjs?v=20261129.9';

export const productionLabels={fer:'Composition',bat:'Édition et relecture',validation:'Version validée',apercu:'Aperçu de composition'};
export const productionRoute=(x,atelier,page,revision)=>route('production',{id:x.id,atelier,page,revision});

const completed=x=>['Validé','Remis'].includes(x.state);
const isPrint=(s,x)=>x.family!=='numerique' || productionSupportName(s,x)!==x.name;
export function hasApprovedPdf(s,x) {
  const proof=pdfProofs(x).at(-1);
  return completed(x) && proof?.round>=3 && proof.revision===x.revision && !x.review && !x.needsNewProof && !compositionBlocker(x) && !briefOutdated(s,x);
}
export function productionStage(s,x) {
  if(compositionBlocker(x) && !completed(x))return 'fer';
  if(hasApprovedPdf(s,x)) return 'validation';
  return x.layoutBrief || pdfProofs(x).length || completed(x) ? 'bat' : 'fer';
}
export function versionContext(s,x,plan) {
  const versions=plan?.commercialVersions ?? commercialVersions(s,x);
  if(versions.length===1){
    const {id,name}=versions[0];
    return 'Version commerciale · '+id+(name && name!==id?' · '+name:'');
  }
  return versions.length ? 'Versions commerciales · '+versions.map(v=>v.id).join(' / ') : 'Version commerciale · '+(x.scope||'Toutes');
}
const command=(name,label,id,accent=true)=>'<button type="button" class="ed-btn'+(accent?' ed-primary':'')+'" data-do="'+name+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';
const date=value=>new Date(value).toLocaleDateString('fr-FR');
export function timeline(v) {
  const {s,x,mode,page}=v;
  const latest=pdfProofs(x).at(-1);
  const approved=hasApprovedPdf(s,x);
  const outstanding=(x.comments||[]).filter(c=>c.revision===x.revision&&!c.resolved).length;
  const states=[
    ['fer',compositionBlocker(x)?'Placement à vérifier':''],
    ['bat',approved?'':latest?'BAT '+latest.round:x.layoutBrief?(briefOutdated(s,x)?'Brief à actualiser':'Brief transmis'):''],
    ['validation',approved?'BAT '+latest.round:!latest||latest.round<3?'À partir du BAT 3':outstanding?outstanding+' à corriger':'En attente']
  ];
  return '<nav class="ed-flow ed-catalogue-tabs" aria-label="Onglets du catalogue">'+states.map(([key,status],i)=>{
    const body='<span aria-hidden="true" class="ed-step-number">'+(i+1)+'</span><strong>'+productionLabels[key]+'</strong>'+
      (status?'<small>'+esc(status)+'</small>':'');
    if(key==='validation'&&!approved)return '<span class="ed-disabled-tab" aria-disabled="true" title="'+esc(status)+'">'+body+'</span>';
    const selected=mode===key || (key==='fer'&&mode==='apercu');
    return '<a href="'+esc(productionRoute(x,key,key==='fer'?page:1))+'"'+(selected?' aria-current="page"':'')+'>'+body+'</a>';
  }).join('')+'</nav>';
}
function briefRows(content,portable=false) {
  return Array.from({length:content.pages},(_,i)=>{
    const blocks=content.blocks.filter(b=>b.page===i+1);
    return '<section><h3>Page '+(i+1)+'</h3>'+(blocks.length?
      '<ul>'+blocks.map(b=>{
        const src=b.image && new URL(b.image,location.href);
        const visual=src && ['https:','http:'].includes(src.protocol) ?
          '<a href="'+esc(src.href)+'">'+(portable?'Visuel source':'Visuel')+'</a>' : '';
        const facts=b.kind==='product'?[b.ref,b.brand,b.pack,euros(b.price),b.note].filter(Boolean):[];
        const geometry=[b.x,b.y,b.w,b.h].map(n=>Number(n.toFixed(1))+' %');
        return '<li><strong>'+esc(b.name)+'</strong>'+
          (facts.length?' · '+facts.map(esc).join(' · '):'')+
          ' <small>Gauche '+geometry[0]+' · Haut '+geometry[1]+' · Largeur '+geometry[2]+' · Hauteur '+geometry[3]+'</small> '+visual+'</li>';
      }).join('')+'</ul>':'<p>Aucun bloc placé.</p>')+'</section>';
  }).join('');
}
function briefMarkup(content,format,portable=false) {
  const source=content.source && new URL(content.source,location.href);
  return '<p>'+[content.operation.title,content.operation.network,format,content.scope].filter(Boolean).map(esc).join(' · ')+'</p>'+
    (content.operation.start?'<p>Dates commerciales · '+esc(date(content.operation.start))+' au '+esc(date(content.operation.end))+'</p>':'')+
    (content.note?'<p>Consignes · '+esc(content.note)+'</p>':'')+
    (source && ['https:','http:'].includes(source.protocol)?'<p><a href="'+esc(source.href)+'">Catalogue de référence</a></p>':'')+
    '<div class="ed-brief-pages">'+briefRows(content,portable)+'</div>';
}
export function briefDownload(s,x) {
  const {version,content}=x.layoutBrief;
  const title=productionSupportName(s,x);
  const html='<!doctype html><html lang="fr"><meta charset="utf-8"><title>Brief infographie · '+esc(title)+
    '</title><style>body{font:16px/1.6 system-ui;max-width:960px;margin:2rem auto;padding:0 1rem;color:#111721}section{border-top:1px solid #ddd;break-inside:avoid}small{display:block}li{margin-bottom:.6rem}</style>'+
    '<h1>Brief infographie · '+esc(title)+'</h1><p>Révision '+version+' · '+esc(date(x.layoutBrief.at))+'</p>'+briefMarkup(content,briefFormat(s,x),true)+'</html>';
  const href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
  const a=document.createElement('a');
  const filename=title.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  a.href=href;a.download='brief-'+(filename||x.id)+'-v'+version+'.html';a.click();
  setTimeout(()=>URL.revokeObjectURL(href),2000);
}

const briefFormat=(s,x)=>isPrint(s,x)?(x.layoutBrief.content.format||'').replace(/^numérique\b/i,'Imprimé'):x.layoutBrief.content.format;
export function briefDetails(v,action) {
  const {s,x,reviewer}=v,brief=x.layoutBrief;
  if(reviewer || !brief)return '';
  const blocker=compositionBlocker(x), stale=blocker||briefOutdated(s,x);
  return '<details class="ed-brief-details"'+(v.showBrief?' open':'')+'><summary>Brief infographie · Révision '+brief.version+
    (stale?' · À actualiser':'')+'</summary><div class="ed-brief"><div class="actions">'+
    action('download-brief','Télécharger le brief')+
    (stale && !blocker && !s.op.closed && !completed(x)?action('brief','Actualiser le brief'):'')+
    '</div>'+briefMarkup(brief.content,briefFormat(s,x))+'</div></details>';
}

const reopen=x=>command('decision','Ouvrir une nouvelle révision',x.id+'|Nouvelle révision',false);
export function stageContent(v,source) {
  const {s,x,mode,reviewer}=v,rounds=pdfProofs(x),latest=rounds.at(-1);
  const stale=briefOutdated(s,x), brief=x.layoutBrief;
  const to=(stage,label)=>link(productionRoute(x,stage,1),label,'quiet');
  if(mode==='validation'){
    const title=isPrint(s,x)?'Prêt à imprimer':'Prêt à diffuser';
    return '<div class="ed-step-panel"><div class="ed-step-copy"><h2>'+title+'</h2><p>BAT '+latest.round+' validé.</p></div>'+
      '<div class="ed-step-callout"><div><strong>'+esc(latest.attachment.name)+'</strong><p>'+
      latest.pages+' page'+(latest.pages>1?'s':'')+(x.state==='Remis'?' · Remise consignée':latest.sent?' · Déposé le '+esc(date(latest.sent)):'')+'</p></div>'+
      '<button type="button" class="ed-btn ed-primary" data-ed="download-pdf">Télécharger le PDF validé</button></div>'+
      '<div class="ed-handover">'+to('bat','Revoir le BAT '+latest.round)+
      (!s.op.closed?reopen(x):'')+
      (!s.op.closed && x.state==='Validé'?command('decision','Consigner la remise',x.id+'|Remis',false):'')+'</div></div>';
  }
  if(reviewer)return '<div class="ed-step-panel"><p>Le PDF apparaîtra ici une fois déposé par l’équipe de production.</p></div>';
  const archive=source?.pdf?'<p><a class="quiet" href="'+esc(source.pdf)+'" target="_blank" rel="noopener">Consulter le PDF de référence ↗</a></p>':'';
  const needsBrief=!brief||stale||compositionBlocker(x);
  const message=s.op.closed?'Opération clôturée.':completed(x)?'Ouvrez une nouvelle révision pour reprendre la mise en page.':
    needsBrief?'Transmettez un brief à jour depuis la composition.':
    'Les relecteurs pourront annoter les pages du PDF déposé.';
  const controls=s.op.closed?'':completed(x)?reopen(x):needsBrief?to('fer','Ouvrir la composition'):
    command('proof-upload','Déposer le PDF du BAT '+nextRound(x),x.id);
  return '<div class="ed-step-panel">'+
    '<div class="ed-step-callout"><div><strong>BAT '+nextRound(x)+' · '+(needsBrief?'En attente du brief':'En attente du PDF')+
    '</strong><p>'+message+'</p></div>'+controls+'</div>'+archive+'</div>';
}

function canValidate(s,x,plan) {
  return x.state==='En revue' && plan.round>=3 && plan.revision===x.revision && !x.review && !x.needsNewProof && !compositionBlocker(x) && !briefOutdated(s,x) &&
    !(x.comments||[]).some(c=>c.revision===plan.revision&&!c.resolved);
}
export function reviewActions(v,action) {
  const {s,x,plan,reviewer}=v;
  if(reviewer || !plan)return '';
  const latest=pdfProofs(x).at(-1),current=latest.revision===plan.revision;
  const stale=compositionBlocker(x)||briefOutdated(s,x);
  const validate=canValidate(s,x,plan);
  return (!s.op.closed&&current&&!stale&&!x.review&&!x.needsNewProof?action('invite','Inviter des relecteurs'):'')+
    (!s.op.closed && current && plan.revision===x.revision && x.state==='En revue'?command('decision','Demander une nouvelle version',x.id+'|En corrections',!validate):'')+
    (!s.op.closed && current && ['En corrections','En préparation'].includes(x.state) && !stale?
      command('proof-upload','Déposer le PDF du BAT '+nextRound(x),x.id):'')+
    (!s.op.closed && validate?command('decision','Valider pour '+(isPrint(s,x)?'impression':'diffusion'),x.id+'|Validé'):'')+
    (!s.op.closed && completed(x) && !hasApprovedPdf(s,x)?reopen(x):'');
}
