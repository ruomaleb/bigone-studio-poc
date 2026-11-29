import {esc,euros,link,route} from './views.mjs?v=20261129.5';
import {briefOutdated,nextRound,pdfProofs} from '../server/edition.mjs?v=20261129.5';
import {isDigitalCatalogue} from '../server/catalogue.mjs?v=20261129.3';

export const productionLabels={fer:'Composition',brief:'Brief infographie',bat:'Relecture PDF',validation:'Validation',apercu:'Aperçu E-catalogue'};
export const productionRoute=(x,atelier,page,revision)=>route('production',{id:x.id,atelier,page,revision});
export function productionStage(s,x) {
  if(['Validé','Remis'].includes(x.state)) return 'validation';
  if(pdfProofs(x).length && x.state!=='En préparation') return 'bat';
  if(x.layoutBrief) return 'brief';
  return 'fer';
}
const primary=(name,label,id)=>'<button type="button" class="ed-btn ed-primary" data-do="'+name+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';
const date=value=>new Date(value).toLocaleDateString('fr-FR');
export function timeline(v) {
  const {s,x,mode,page}=v;
  const proofs=pdfProofs(x);
  const complete=['Validé','Remis'].includes(x.state);
  const states=[
    ['fer',x.layoutBrief?'Composition préparée':'Placer produits et visuels'],
    ['brief',x.layoutBrief?(briefOutdated(s,x)?'À actualiser':'Brief transmis'):'Transmettre à l’infographie'],
    ['bat',proofs.length?'BAT '+proofs.at(-1).round+' · '+x.state:'Déposer le BAT 1'],
    ['validation',complete?(x.review || briefOutdated(s,x)?'Nouvelle revue requise':'PDF validé'):'À partir du BAT 3']
  ];
  return '<nav class="ed-flow" aria-label="Étapes de production">'+states.map(([key,status],i)=>
    '<a href="'+esc(productionRoute(x,key,key==='fer'?page:1))+'" '+(mode===key?'aria-current="step"':'')+'><span class="ed-step-number">'+(i+1)+'</span><span><strong>'+productionLabels[key]+'</strong><small>'+esc(status)+'</small></span></a>').join('')+'</nav>';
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
export function briefMarkup(content,portable=false) {
  const source=content.source && new URL(content.source,location.href);
  return '<p>'+[content.operation.title,content.operation.network,content.format,content.scope].filter(Boolean).map(esc).join(' · ')+'</p>'+
    (content.operation.start?'<p>Dates commerciales · '+esc(date(content.operation.start))+' au '+esc(date(content.operation.end))+'</p>':'')+
    (content.note?'<p>Consignes · '+esc(content.note)+'</p>':'')+
    (source && ['https:','http:'].includes(source.protocol)?'<p><a href="'+esc(source.href)+'">Catalogue de référence</a></p>':'')+
    '<div class="ed-brief-pages">'+briefRows(content,portable)+'</div>';
}
export function briefDownload(x) {
  const {version,content}=x.layoutBrief;
  const html='<!doctype html><html lang="fr"><meta charset="utf-8"><title>Brief infographie · '+esc(x.name)+
    '</title><style>body{font:16px/1.6 system-ui;max-width:960px;margin:2rem auto;padding:0 1rem;color:#111721}section{border-top:1px solid #ddd;break-inside:avoid}small{display:block}li{margin-bottom:.6rem}</style>'+
    '<h1>Brief infographie · '+esc(x.name)+'</h1><p>Version '+version+' · '+esc(date(x.layoutBrief.at))+'</p>'+briefMarkup(content,true)+'</html>';
  const href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=href;a.download='brief-'+x.id+'-v'+version+'.html';a.click();
  setTimeout(()=>URL.revokeObjectURL(href),2000);
}
export function stageContent(v,action,source) {
  const {s,x,mode,reviewer}=v,rounds=pdfProofs(x),latest=rounds.at(-1);
  const stale=briefOutdated(s,x), brief=x.layoutBrief;
  const editable=!s.op.closed && !['Validé','Remis'].includes(x.state);
  const to=(stage,label)=>link(productionRoute(x,stage,1),label,'quiet');
  const file=latest && action('download-pdf','Télécharger le BAT '+latest.round);
  if(mode==='brief')return '<div class="ed-step-panel"><div class="ed-step-copy"><h2>Brief infographie</h2><p>Retrouvez la pagination, les offres, les prix, les mentions, les visuels et les consignes transmis aux infographistes.</p></div>'+
    (brief?'<div class="ed-step-callout"><div><strong>Brief v'+brief.version+' · '+esc(date(brief.at))+'</strong><p>'+
      (stale?'La composition ou l’offre a évolué. Actualisez le brief avant le prochain dépôt.':'Le brief est disponible pour les infographistes.')+
      '</p></div><div class="actions">'+action('download-brief','Télécharger le brief')+
      (stale&&editable?action('brief','Actualiser le brief'):to('bat',rounds.length?'Voir les PDF':'Passer au dépôt du PDF'))+'</div></div>'+
      '<div class="ed-brief">'+briefMarkup(brief.content)+'</div>':
      '<div class="ed-step-callout"><p>Préparez la composition, puis enregistrez le brief dans ce dossier.</p>'+to('fer','Ouvrir la composition')+'</div>')+'</div>';
  if(mode==='validation'){
    const decided=['Validé','Remis'].includes(x.state);
    const approved=decided && !x.review && !stale;
    const print=x.family!=='numerique'||isDigitalCatalogue(x);
    const ready=print?'Prêt à imprimer':'Prêt à diffuser';
    const canApprove=latest?.round>=3 && latest.revision===x.revision && x.state==='En revue' && !stale && !x.review &&
      !(x.comments||[]).some(c=>c.revision===latest.revision && !c.resolved);
    return '<div class="ed-step-panel"><div class="ed-step-copy"><h2>'+(approved?ready:'Validation avant '+(print?'impression':'diffusion'))+'</h2><p>'+
      (approved?(latest?'BAT '+latest.round+' validé. Vous pouvez télécharger le PDF final.':'La validation de ce support figure dans son historique.'):
        decided?'Le dossier a évolué depuis la validation. Ouvrez une nouvelle révision.':
        'La validation finale est disponible à partir du BAT 3 après traitement des corrections du PDF en cours.')+'</p></div><div class="ed-step-callout"><div>'+
      (latest?'<strong>'+esc(latest.attachment.name)+'</strong><p>BAT '+latest.round+' · '+latest.pages+' page'+(latest.pages>1?'s':'')+'</p>':'<p>Les PDF déposés apparaîtront ici.</p>')+
      '</div><div class="actions">'+(decided?(approved?(file||''):'')+(approved&&x.state==='Validé'&&!s.op.closed&&latest?primary('decision','Consigner la remise',x.id+'|Remis'):'')+
        (!s.op.closed?primary('decision','Ouvrir une nouvelle révision',x.id+'|Nouvelle révision'):''):
        to('bat','Revenir à la relecture')+(canApprove&&!s.op.closed?primary('decision','Valider pour '+(print?'impression':'diffusion'),x.id+'|Validé'):''))+'</div></div></div>';
  }
  const archive=source?.pdf && !reviewer && '<p><a class="quiet" href="'+esc(source.pdf)+'" target="_blank" rel="noopener">Consulter le PDF de référence ↗</a></p>';
  return '<div class="ed-step-panel"><div class="ed-step-copy"><h2>Relecture PDF</h2><p>'+
    (reviewer?'Le PDF apparaîtra ici une fois déposé par l’équipe de production.':'Déposez le PDF mis en page par les infographistes. Les commentaires seront ancrés sur ses pages.')+
    '</p></div>'+(reviewer?'':'<div class="ed-step-callout"><div><strong>BAT '+nextRound(x)+' · '+(brief&&!stale?'En attente du PDF':'En attente du brief')+
    '</strong>'+(!brief||stale?'<p>Transmettez le brief à jour pour ouvrir le dépôt.</p>':'')+'</div>'+
    (brief&&!stale&&editable?primary('proof-upload','Déposer le PDF du BAT '+nextRound(x),x.id):to('brief','Ouvrir le brief'))+'</div>'+(archive||''))+'</div>';
}

export function reviewActions(v,action) {
  const {s,x,plan,reviewer}=v;
  if(reviewer || !plan)return '';
  const latest=pdfProofs(x).at(-1),current=latest.revision===plan.revision && x.revision===plan.revision;
  const stale=briefOutdated(s,x);
  return action('download-pdf','Télécharger le PDF')+(!s.op.closed?action('invite','Inviter des relecteurs'):'')+
    (!s.op.closed && current && x.state==='En revue'?primary('decision','Demander une nouvelle version',x.id+'|En corrections'):'')+
    (!s.op.closed && latest.revision===plan.revision && ['En corrections','En préparation'].includes(x.state) && !stale?
      primary('proof-upload','Déposer le PDF du BAT '+nextRound(x),x.id):'')+
    (current && ['En revue','Validé','Remis'].includes(x.state) && latest.round>=3?link(productionRoute(x,'validation',1),'Ouvrir la validation','quiet'):'');
}
