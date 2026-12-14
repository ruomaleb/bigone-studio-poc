import {isDigitalCatalogue,cataloguePublication} from '../server/catalogue.mjs?v=20261129.9';
import {cataloguePreviewButton} from './catalogue-preview.mjs?v=20261214.4';
import {esc,route} from './views.mjs?v=20261214.4';
import {eligible} from '../server/model.mjs?v=20261214.1';
import {missingBonialUnit,displayVersions,versionLabel} from '../server/brico.mjs?v=20261129.9';
import {flowDestination,flowLabel,promoDestinationKey} from '../server/promo-flows.mjs?v=20261129.9';

const icons={
  open:'<path d="m9 6 6 6-6 6"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>'
};
const svg=key=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';
const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
const day=value=>String(value||'').slice(0,10);
const french=date=>/^\d{4}-\d\d-\d\d$/.test(day(date))?day(date).split('-').reverse().join('/'):'—';
const boardKeys=['recherche','destination','version','statut','validite','publication','tri'];
export function boardParams(q){
  const p=Object.fromEntries(boardKeys.map(k=>[k,q.get(k)]).filter(([,v])=>v));
  if(!p.destination&&q.get('famille'))p.destination=q.get('famille');
  if(p.destination==='\u00c9-catalogue')p.destination='E-catalogue';
  if(p.destination&&promoDestinationKey(p.destination)==='shopfully')p.destination='Shopfully';
  return p;
}
const partnerMarks=new Map([
  ['E-catalogue','../assets/bigone-logo.png'],
  ['Bonial','../assets/partenaires/bonial.png']
]);
function destinationMark(name) {
  const asset=partnerMarks.get(name);
  return asset ? '<span class="flow-partner" aria-hidden="true"><img src="'+asset+'" alt="" width="24" height="24"></span>' : '';
}
function filterSelect(key,label,options,value,all){
  return '<label class="board-select"><span class="visually-hidden">'+label+'</span><select name="'+key+'" aria-label="'+label+'"><option value="">'+all+'</option>'+
    options.map(([id,name])=>'<option value="'+esc(id)+'"'+(value===id?' selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>';
}
function filterDate(name,label,value){
  return '<label class="board-date"><span>'+label+'</span><input type="date" name="'+name+'" value="'+esc(value)+'"></label>';
}
function entries(s,editions,p,catalogue){
  const all=s.config.versions.map(v=>v.id);
  const records=[];
  for(const x of s.supports.filter(isDigitalCatalogue)){
    const territorial=catalogue?.support.id===x.id && editions.length>0;
    const publication=territorial?cataloguePublication(s,catalogue.source):null;
    const versions=territorial?[...new Set(editions.map(e=>e[2]))]:all.includes(x.scope)?[x.scope]:all;
    records.push({name:'E-catalogue',supportId:x.id,label:x.name,versions,stage:publication?'Aperçu de recette':x.state||'En préparation',
      planned:publication?.planned||'',observed:publication?.observed||'',
      url:v=>territorial?route('flux',{...p,vue:'editions',assortiment:v}):route('production',{id:x.id})});
  }
  for(const f of s.flows){
    const missing=missingBonialUnit(s,f);
    records.push({name:flowDestination(f.name),label:flowLabel(f.name),versions:[all.includes(f.v)?f.v:'sans-version'],
      stage:missing||f.review?'À vérifier':f.stage||'À contrôler',
      reason:missing?'Unité de vente de '+missing.name+' à renseigner':f.review?'Offre modifiée depuis la remise':'',
      observed:day(f.delivered||f.generated||f.checked),
      observedLabel:f.delivered?(f.stage==='Déposé en recette'?'Déposé le':'Remis le'):f.generated?'Généré le':'Contrôlé le',
      url:()=>route('flux',{...p,id:f.id})});
  }
  return records;
}
function statusTone(stage){
  if(['À corriger','À vérifier','En corrections'].includes(stage))return 'alert';
  if(['Validé','Contrôlé','Remis','Généré','Déposé en recette'].includes(stage))return 'good';
  return 'pending';
}
function badge(record,version,duplicate,versionName){
  const label=[record.label,versionName,record.stage,record.reason].filter(Boolean).join(' · ');
  return '<a class="flow-badge" href="'+esc(record.url(version))+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+
    (duplicate?'<strong>'+esc(record.label)+'</strong>':'')+
    '<span class="flow-state tone-'+statusTone(record.stage)+'">'+esc(record.stage)+svg('open')+'</span>'+
    (record.reason?'<span class="flow-reason">'+esc(record.reason)+'</span>':'')+
    (record.planned?'<time datetime="'+esc(record.planned)+'">Prévu le '+french(record.planned)+'</time>':'')+
    (record.observed?'<time datetime="'+esc(record.observed)+'">'+(record.observedLabel||'Suivi du')+' '+french(record.observed)+'</time>':'')+'</a>'+
    (record.supportId?cataloguePreviewButton(record.supportId,version):'');
}
export function flowBoard(s,q,editions,catalogue){
  const p=boardParams(q),records=entries(s,editions,p,catalogue),configured=displayVersions(s);
  const destinations=(catalogue?.source.destinations||[]).map(name=>promoDestinationKey(name)==='shopfully'?'Shopfully':name);
  const names=[...new Set([...destinations,...records.map(c=>c.name)])];
  const states=[...new Set(records.map(c=>c.stage))];
  if(names.length)states.push('Non prévu');
  const columns=p.destination?names.filter(name=>name===p.destination):names;
  const versions=configured.map(v=>({...v,count:eligible(s,v.id).length}));
  if(records.some(c=>c.versions.includes('sans-version')))versions.push({id:'sans-version',name:'À affecter',count:null});
  const term=norm(p.recherche).trim();
  const rows=[];
  for(const version of versions){
    if(p.version&&p.version!==version.id)continue;
    if(p.validite&&!(s.op.start<=p.validite&&p.validite<=s.op.end))continue;
    const cells=columns.map(name=>records.filter(c=>c.name===name&&c.versions.includes(version.id)));
    const matching=cells.map(items=>items.filter(c=>(!p.statut||c.stage===p.statut)&&(!p.publication||c.planned===p.publication)));
    const notPlanned=p.statut==='Non prévu'&&!p.publication&&cells.some(items=>!items.length);
    if((p.statut||p.publication||p.destination&&!columns.length)&&!notPlanned&&!matching.some(items=>items.length))continue;
    const searchable=[s.op.id,s.op.title,version.id,version.name,version.desc,...matching.flat().flatMap(c=>[c.name,c.label,c.stage,c.reason])];
    if(term&&!norm(searchable.join(' ')).includes(term))continue;
    rows.push({version,cells,matching});
  }
  const sort=p.tri||'version',byName=sort.replace(/^-/,'')==='nom';
  const order = version => byName ? version.name : versions.indexOf(version);
  rows.sort((a,b)=>String(order(a.version)).localeCompare(String(order(b.version)),'fr',{numeric:true})*(sort.startsWith('-')?-1:1));
  const sortable=(key,title)=>'<th scope="col"'+(sort.replace(/^-/,'')===key?' aria-sort="'+(sort.startsWith('-')?'descending':'ascending')+'"':'')+'><a href="'+esc(route('flux',{...p,tri:sort===key?'-'+key:key}))+'">'+title+' <span aria-hidden="true">'+(sort===key?'↑':sort==='-'+key?'↓':'↕')+'</span></a></th>';
  const activeFilters=Object.keys(p).filter(k=>!['tri','recherche'].includes(k)).length;
  const filters='<form id="flow-filters" class="filters board-filters" role="search"><div class="board-search"><label class="board-query">'+svg('search')+
    '<input type="search" name="recherche" aria-label="Rechercher dans les flux" placeholder="Rechercher" value="'+esc(p.recherche)+'"></label>'+
    '<button type="submit" class="act board-apply" aria-label="Rechercher">'+svg('search')+'<span>Rechercher</span></button></div>'+
    '<button type="button" class="board-toggle" data-flow-toggle aria-expanded="false" aria-controls="board-options">Filtres'+(activeFilters?' ('+activeFilters+')':'')+'</button><div id="board-options" class="board-options">'+
    filterSelect('destination','Destination',names.map(v=>[v,v]),p.destination,'Tous les flux')+
    filterSelect('version','Version',versions.map(v=>[v.id,v.id==='sans-version'?v.name:versionLabel(s,v.id)]),p.version,'Toutes les versions')+
    filterSelect('statut','État du flux',states.map(v=>[v,v]),p.statut,'Tous les états')+
    '<div class="board-dates">'+filterDate('validite','Validité',p.validite)+filterDate('publication','Publication prévue',p.publication)+'</div></div>'+
    (Object.keys(p).length?'<a href="#flux" class="quiet board-reset">Réinitialiser</a>':'')+'</form>';
  const head='<thead><tr>'+sortable('version','Version')+sortable('nom','Assortiment')+
    columns.map(name=>{
      const label=destinationMark(name)+esc(name);
      const target=name==='E-catalogue'&&editions.length>0;
      return '<th scope="col" class="flow-head">'+(target?'<a class="flow-destination" href="'+esc(route('flux',{...p,vue:'editions'}))+
        '" title="Toutes les éditions E-catalogue">'+label+'</a>':'<span class="flow-destination">'+label+'</span>')+'</th>';
    }).join('')+'</tr></thead>';
  const body=rows.map(({version:v,cells,matching})=>{
    return '<tr><th scope="row"><span class="version-code">'+esc(v.id==='sans-version'?'À affecter':versionLabel(s,v.id))+'</span>'+
      (v.count!==null?'<small>'+v.count+' offre'+(v.count===1?'':'s')+'</small>':'')+'</th><td class="assortment">'+esc(v.desc||v.name)+'</td>'+
      columns.map((name,i)=>'<td data-label="'+esc(name)+'" class="flow-cell">'+(matching[i].length?matching[i].map(c=>badge(c,v.id,matching[i].length>1,versionLabel(s,v.id))).join(''):!cells[i].length?'<span class="flow-off">Non prévu</span>':'<span class="flow-muted">Hors filtre</span>')+'</td>').join('')+'</tr>';
  }).join('');
  const matrix=route('supports',{vue:'matrice',typologie:'flux-promo'});
  return '<section class="sheet flow-board" aria-labelledby="flow-title"><div class="hrow sectionhead"><h2 id="flow-title">Mes flux</h2>'+
    '<a class="act" href="'+esc(matrix)+'">'+(s.op.closed?'Voir les affectations':'Affecter les produits')+'</a></div>'+filters+
    (!records.length?'<div class="flow-empty"><p>Aucun flux configuré pour cette opération.</p><a href="#supports">Ouvrir les supports en préparation</a></div>':
      rows.length?'<div class="flow-scroll" tabindex="0" role="region" aria-label="Flux par version et destination"><table>'+head+'<tbody>'+body+'</tbody></table></div>':
      '<div class="flow-empty" role="status"><p>Aucun flux pour ces critères.</p><a href="#flux">Effacer les filtres</a></div>')+'</section>';
}
