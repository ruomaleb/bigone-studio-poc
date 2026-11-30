import {isDigitalCatalogue,productFamily,sourceCatalogue} from '../server/catalogue.mjs?v=20261130.5';
import {versionLabel} from '../server/brico.mjs?v=20261129.9';
import {promoProducts} from '../server/promo-flows.mjs?v=20261129.9';
import {photo} from '../server/edition.mjs?v=20261129.9';
import {esc,euros} from './views.mjs?v=20261129.9';

const frenchDate = new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const day = value => Number.isFinite(Date.parse(value)) ? frenchDate.format(new Date(value)) : '';
const imageUrl = value => /^https:\/\/[^\s]+$|^\.\.\/assets\/[\w/.-]+$/i.test(value||'') ? value : '';
const grouped = products => products.length+' offre'+(products.length===1?'':'s');

export function cataloguePreviewButton(support,version,edition='') {
  return '<button type="button" class="act catalogue-preview-open" aria-haspopup="dialog" data-catalogue-preview="'+esc(support)+'" data-version="'+esc(version)+'" data-edition="'+esc(edition)+'">Aperçu E-catalogue</button>';
}

function offer(state,p,family) {
  const visual=imageUrl(photo(state,p));
  const details=p.description||p.pack||'';
  return '<article class="catalogue-offer" data-family="'+family+'"><div class="catalogue-packshot">'+
    (visual ? '<img src="'+esc(visual)+'" alt="" loading="lazy">' : '')+'</div><div class="catalogue-offer-copy"><h4>'+esc(p.name)+'</h4>'+
    '<strong class="catalogue-price">'+esc(p.price==null?'Prix à renseigner':euros(p.price))+'</strong>'+
    (details ? '<p>'+esc(details)+'</p>' : '')+'</div></article>';
}

export function openCataloguePreview(dialog,state,trigger) {
  const {cataloguePreview,version,edition}=trigger.dataset;
  const support=state.supports.find(item=>item.id===cataloguePreview && isDigitalCatalogue(item));
  if (!support || !state.config.versions.some(item=>item.id===version)) return;
  const source=sourceCatalogue(state,support);
  const editions=source?.editions||[];
  if (edition && !editions.some(([id,,scope])=>id===edition && scope===version)) return;
  if (editions.length ? !editions.some(([,,scope])=>scope===version) : support.scope && !['Toutes',version].includes(support.scope)) return;
  const products=promoProducts(state,version,'BigOne');
  const name=source?.commercial?.name||state.op.title;
  const theme=source?.commercial?.theme;
  const hero=imageUrl(source?.commercial?.image);
  const start=day(state.op.start), end=day(state.op.end);
  const territory=editions.find(([id])=>id===edition)?.[1];
  const label=versionLabel(state,version);
  const families=new Map();
  for (const product of products) {
    const family=productFamily(state,product);
    if (!families.has(family)) families.set(family,[]);
    families.get(family).push(product);
  }
  const panels=[...families.entries()];
  const pages=(source?.pages||[]).filter(page=>imageUrl(page.image));
  dialog.dataset.theme=theme==='brico-deco'?'brico-deco':'';
  dialog.innerHTML='<header class="catalogue-preview-top"><div><span>'+esc(state.op.network||'')+'</span><h2 id="catalogue-preview-title">E-catalogue · '+esc(state.op.title)+'</h2></div>'+
    '<button type="button" class="catalogue-close" aria-label="Fermer l’aperçu" autofocus>×</button></header>'+
    '<div class="catalogue-preview-body"><section class="catalogue-hero"'+(hero?' data-has-visual':'')+'><div class="catalogue-hero-copy">'+
    '<p class="catalogue-period">'+esc(start&&end?'Du '+start+' au '+end:'')+'</p><h3>'+esc(name)+'</h3><p class="catalogue-edition">'+esc([label,territory].filter(Boolean).join(' · '))+'</p></div>'+
    (hero?'<img class="catalogue-ambiance" src="'+esc(hero)+'" alt="Fauteuil jaune dans un intérieur Brico & Déco">':'')+'</section>'+
    '<div class="catalogue-store"><nav class="catalogue-families" aria-label="Rayons">'+
    ['Tous les produits',...families.keys()].map((item,i)=>'<button type="button" data-catalogue-family="'+i+'" aria-pressed="'+(i===0)+'">'+esc(item)+'</button>').join('')+'</nav>'+
    '<div class="catalogue-content">'+(pages.length?'<div class="catalogue-view" role="group" aria-label="Mode d’aperçu"><button type="button" data-catalogue-view="products" aria-pressed="true">Produits</button><button type="button" data-catalogue-view="pages" aria-pressed="false">Catalogue PDF</button></div>':'')+
    '<section class="catalogue-products"><div class="catalogue-products-heading"><h3>Tous les produits</h3><p role="status">'+grouped(products)+'</p></div>'+
    '<div class="catalogue-offers">'+panels.map(([,items],i)=>items.map(p=>offer(state,p,i+1)).join('')).join('')+'</div>'+
    (products.length?'':'<p>Aucune offre pour cette version.</p>')+'</section>'+
    (pages.length?'<section class="catalogue-pages" hidden><h3>Catalogue PDF de référence</h3><p>Édition d’origine · Les prix et dates affichés dans le PDF peuvent différer de cette opération.</p><div>'+
      pages.map(page=>'<figure><img src="'+esc(page.image)+'" alt="" loading="lazy"><figcaption>'+esc(page.label)+'</figcaption></figure>').join('')+'</div></section>':'')+'</div></div></div>';
  const buttons=[...dialog.querySelectorAll('[data-catalogue-family]')];
  const article=dialog.querySelector('.catalogue-products');
  const pageView=dialog.querySelector('.catalogue-pages');
  const selectFamily=button=>{
    const index=Number(button.dataset.catalogueFamily);
    for (const item of buttons) item.setAttribute('aria-pressed',String(item===button));
    for (const item of article.querySelectorAll('[data-family]')) item.hidden=index!==0 && Number(item.dataset.family)!==index;
    article.querySelector('h3').textContent=button.textContent;
    article.querySelector('[role=status]').textContent=grouped(index?panels[index-1][1]:products);
  };
  for (const button of buttons) button.onclick=()=>selectFamily(button);
  const views=[...dialog.querySelectorAll('[data-catalogue-view]')];
  for (const button of views) button.onclick=()=>{
    const showPages=button.dataset.catalogueView==='pages';
    for (const item of views) item.setAttribute('aria-pressed',String(item===button));
    article.hidden=showPages;
    pageView.hidden=!showPages;
    dialog.querySelector('.catalogue-families').hidden=showPages;
  };
  dialog.querySelector('.catalogue-close').onclick=()=>dialog.close();
  dialog.onclose=()=>trigger.isConnected && trigger.focus();
  dialog.showModal();
}
