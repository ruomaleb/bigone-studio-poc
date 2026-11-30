import {flowBoard,boardParams} from './flow-board.mjs?v=20261130.5';
import {cataloguePreviewButton} from './catalogue-preview.mjs?v=20261130.5';
import {versionLabel} from '../server/brico.mjs?v=20261129.3';
import {esc,tag,btn,card,table,route,link,field,euros,flows} from './views.mjs?v=20261129.9';
import {promoProducts} from '../server/promo-flows.mjs?v=20261129.9';
import {photo} from '../server/edition.mjs?v=20261129.3';
import {operationCatalogue,cataloguePublication} from '../server/catalogue.mjs?v=20261129.9';

const tr=(...v)=>'<tr>'+v.map(s=>'<td>'+s+'</td>').join('')+'</tr>';
const go=(vue,label,params={},cls='act')=>link(route('flux',{...params,vue}),label,cls);
export function monitor(s,q) {
  const view=q.get('vue');
  const keep=boardParams(q),version=q.get('assortiment');
  const catalogue=operationCatalogue(s), source=catalogue?.source, support=catalogue?.support;
  const configuredEditions=(source?.editions||[]).filter(([, ,v])=>s.config.versions.some(item=>item.id===v));
  const back=link(route('flux',keep),'← Mes flux','quiet');
  if(q.has('id'))return flows(s,q,back);
  if(!['editions','visuels','enrichis'].includes(view))return flowBoard(s,q,configuredEditions,catalogue);
  const doc=configuredEditions.find(d=>d[0]===q.get('edition'));
  if(!support || !configuredEditions.length)return card('Éditions E-catalogue',back+'<p>Aucune édition territoriale configurée.</p>');
  const detailParams={...keep,assortiment:version};
  const publication=cataloguePublication(s,source);
  const catalogueInfo=publication?'Suivi de recette du '+esc(publication.observed)+'. Publication prévue le '+esc(publication.planned)+'. Reçu '+esc(publication.receipt)+' · En attente de confirmation de publication.':
    'Support du dossier · '+esc(support.state)+' · R'+esc(support.revision)+'.';
  const currentEditions=configuredEditions.filter(([, ,v])=>!version||v===version);
  if(view==='editions'){
    return card('Flux E-catalogue',back+'<p>'+esc(s.op.title)+' · '+currentEditions.length+(currentEditions.length===1?' édition territoriale':' éditions territoriales')+(version?' · '+esc(versionLabel(s,version)):'')+' · '+catalogueInfo+'</p>'+link(route('production',{id:support.id}),'Ouvrir le support E-catalogue')+
      table(['Document','Édition','Version','Produits','Aperçu Studio'],currentEditions.map(([id,title,v])=>tr(esc(id),esc(title),esc(versionLabel(s,v)),promoProducts(s,v,'BigOne').length,
        cataloguePreviewButton(support.id,v,id)+' '+go('visuels','Ouvrir les visuels',{...detailParams,edition:id})+' '+go('enrichis','Contenus enrichis',{...detailParams,edition:id})+' '+btn('pilot-copy','Copier le lien Studio',route('flux',{...detailParams,vue:'visuels',edition:id}))))));
  }
  if(view==='visuels'||view==='enrichis'){
    if(!doc||!currentEditions.includes(doc))return card('Édition introuvable',go('editions','Retour aux éditions',detailParams));
    const products=promoProducts(s,doc[2],'BigOne'), lookup=id=>products.find(p=>p.id===id);
    const nav='<div class="actions">'+go('editions','← Éditions',detailParams)+go('visuels','Visuels d’accueil',{...detailParams,edition:doc[0]})+go('enrichis','Contenus enrichis',{...detailParams,edition:doc[0]})+'</div>';
    const context='<p>'+esc(doc[0])+' · '+esc(doc[1])+' · '+esc(versionLabel(s,doc[2]))+' · '+products.length+' offres · '+esc(s.op.start)+' au '+esc(s.op.end)+'</p>';
    if(view==='visuels'){
      const gallery=(source.homeOffers||[]).map(lookup).filter(Boolean);
      return card('Visuels de la page d’accueil',nav+context+(gallery.length?'<div class="kit-gallery">'+gallery.map((p,i)=>'<a href="'+esc(route('produits',{id:p.id}))+'"><div><small>NANOTERA · BRICO-DÉCO</small><h3>'+esc(p.name)+'</h3><strong>'+esc(euros(p.price))+'</strong><small>Emplacement '+(i+1)+'</small></div><img src="'+esc(photo(s,p))+'" alt="'+esc(p.name)+'"></a>').join('')+'</div>':'<p>Aucun emplacement d’accueil configuré pour cette édition.</p>'));
    }
    const day=q.get('date')||publication?.observed||s.op.start;
    const rows=(source.enrichments||[]).filter(([,id])=>lookup(id)).map(([name,id,category,type,device,pos,action,start])=>{
      const p=lookup(id),state=day<start?'Planifié':day>s.op.end?'Échu':'Actif';
      return tr(link(route('produits',{id}),name,'quiet'),tag(state,state==='Actif'?'good':''),esc(category),esc(type),esc(device),esc(pos),esc(action),esc(start)+' au '+esc(s.op.end),'<img class="kit-thumb" src="'+esc(photo(s,p))+'" alt="Vignette '+esc(p.name)+'">');
    });
    return card('Contenus enrichis',nav+context+'<form class="filters" id="pilot-date">'+field('date','Simuler la date',day,'date','required')+'<button class="act">Afficher</button></form>'+table(['Nom','Statut','Catégorie','Type','Affichage','Insertion','Action','Validité','Média'],rows)+(rows.length?'':'<p>Aucun enrichissement associé.</p>')+'<p class="sub">Données éditoriales du scénario. Les vignettes vidéo illustrent leur emplacement.</p>');
  }
}
