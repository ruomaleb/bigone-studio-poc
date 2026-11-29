let key='', resource=null, generation=0, observer=null;
const thumbnails=new Map();
const pages=new Map();
async function loadPdf(input) {
  const lib=await import('../assets/pdfjs/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc=new URL('../assets/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
  return lib.getDocument({...input,isEvalSupported:false,useSystemFonts:true}).promise;
}
export async function countPdfPages(file) {
  const document=await loadPdf({data:new Uint8Array(await file.arrayBuffer())});
  try{return document.numPages;}
  finally{await document.destroy();}
}
export const proofBytes=base64=>Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
async function fetchPdf(plan,api) {
  const file=await api('/file',{id:plan.attachment.id});
  return loadPdf({data:proofBytes(file.content)});
}
async function draw(pdf,page,limit) {
  const content=await pdf.getPage(page),size=content.getViewport({scale:1});
  const scale=Math.min(2,limit/Math.max(size.width,size.height));
  const viewport=content.getViewport({scale}),canvas=document.createElement('canvas');
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  await content.render({canvas,viewport}).promise;
  return {canvas,size};
}
function visibleThumbnails(paper,pdf,id) {
  const list=paper.closest('.ed-desk')?.querySelector('.ed-pages');
  if(!list)return;
  observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      observer?.unobserve(target);
      const page=Number(target.dataset.thumbnail);
      if(!thumbnails.has(page))thumbnails.set(page,draw(pdf,page,140).then(({canvas})=>canvas.toDataURL('image/webp')));
      thumbnails.get(page).then(url=>{
        if(key!==id || !target.isConnected)return;
        const img=new Image();img.alt='';img.src=url;target.replaceChildren(img);
      }).catch(()=>{});
    }
  },{root:list});
  for(const target of list.querySelectorAll('[data-thumbnail]'))observer.observe(target);
}
export async function mountProof(plan,page,paper,api) {
  const slot=paper?.querySelector('.ed-file-layer');
  if(!slot)return;
  const id=plan.attachment.id, gen=++generation;
  observer?.disconnect();
  try{
    if(key!==id){
      resource?.then(old=>old.destroy()).catch(()=>{});
      thumbnails.clear();
      pages.clear();
      key=id;resource=fetchPdf(plan,api);
    }
    const pdf=await resource;
    if(gen!==generation||!slot.isConnected)return;
    if(pdf.numPages!==plan.pages)throw new Error('Nombre de pages incorrect');
    if(!pages.has(page)){
      if(pages.size===3)pages.delete(pages.keys().next().value);
      pages.set(page,draw(pdf,page,1500));
    }
    const {canvas,size}=await pages.get(page);
    if(gen!==generation||!slot.isConnected)return;
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Page '+page+' du PDF');
    paper.style.aspectRatio=size.width+'/'+size.height;
    paper.style.width='min(calc(96cqw * var(--ed-zoom,1)),calc('+(96*size.width/size.height)+'cqh * var(--ed-zoom,1)))';
    slot.classList.add('ed-pdf-ready');
    slot.removeAttribute('role');
    slot.replaceChildren(canvas);paper.dataset.proofReady='true';
    visibleThumbnails(paper,pdf,id);
  }catch{
    if(gen!==generation||!slot.isConnected)return;
    key='';slot.textContent='Impossible d’afficher cette page du PDF.';paper.dataset.proofReady='false';
  }
}
