/* Accès au catalogue et destinations communes au dossier et à la liste. */
const StudioDirectory = (() => {
  const SB='https://etmuhdohnalwxlqhsfnf.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV0bXVoZG9obmFsd3hscWhzZm5mIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ2NDUxMzUsImV4cCI6MjExMDIyMTEzNX0.Jiy4H8jHLm3ykZF-673Lu_RGyhEc9YDre9LitZ6w5tg',HD={apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'};

  async function readDocs(filters={},signal){
    const query=new URLSearchParams({select:'col,id,data,version',order:'col,id',...filters});
    const response=await fetch(SB+'/rest/v1/docs?'+query,{headers:HD,signal});
    if(!response.ok)throw Error('Catalogue indisponible.');
    return response.json();
  }

  const suivi = operation => operation.suivi ?? operation.source !== 'public';
  const organizationKey = 'bos-organisation';
  const defaultOrganization = 'Réseau à préciser';
  const organizationName = operation => (operation.reseau || ((operation.enseignes||[]).some(e=>/(^|\s)U(\s|$)/.test(e))?'Magasins U':operation.enseignes?.[0]) || defaultOrganization).trim() || defaultOrganization;
  const organizationId = value => String(value??'').trim().normalize('NFC').toLocaleLowerCase('fr');
  function organizations(operations) {
    const names=new Map();
    for(const operation of operations){
      const name=organizationName(operation);
      const id=organizationId(name);
      if(!names.has(id))names.set(id,name);
    }
    return [...names.values()].sort((a,b)=>a.localeCompare(b,'fr'));
  }
  function selectedOrganization(){try{return localStorage.getItem(organizationKey)||'';}catch{return '';}}
  function selectOrganization(name){
    try{if(name)localStorage.setItem(organizationKey,name);else localStorage.removeItem(organizationKey);}catch{}
  }

  const examples = {'bd-2704-deco':{production:true}, 'u-2649-pbs':{legacyStorage:true}};
  const example = id => Object.hasOwn(examples,id)?examples[id]:null;
  const canOpen = (operation,role) => role==='responsable' || !operation.cloture && !!example(operation.id);
  const legacyInvitationOperation = Object.keys(examples).find(id=>examples[id].legacyStorage);

  async function checkAccess(code) {
    const response=await fetch(SB+'/rest/v1/rpc/studio_write2',{
      method:'POST',headers:HD,body:JSON.stringify({p_code:code,p_op:'check'}),signal:AbortSignal.timeout(12000)
    }).catch(()=>null);
    if(!response?.ok)throw Error('Connexion impossible. Réessayez dans un instant.');
    const access=await response.json();
    if(access?.ok!==true)throw Object.assign(Error('Code refusé. Vérifiez votre saisie.'),{status:403});
    return access;
  }

  function target(kind, operation, params, role) {
    const id = operation.id;
    const fromDirectory = role==='responsable' && !params.has('classique')
      ? {produits:'produits', assets:'production', supports:'supports'}[kind] : '';
    const destination = params.get('destination') || fromDirectory || '';
    const page = destination.split('?')[0];
    if (['informations','participants','supports','configurer','produits','production','flux'].includes(page)) {
      const demo = example(id);
      if (canOpen(operation,role) || (!operation.cloture && page==='flux')) {
        const query = new URLSearchParams({op:id});
        if (operation.cloture) query.set('mode','archive');
        else if (params.get('mode') === 'partage' || !demo || role==='responsable' && params.get('mode')!=='essai' && !params.has('parcours')) query.set('mode','partage');
        if (!operation.cloture && demo?.production && params.get('parcours') === 'production') query.set('parcours','production');
        if (params.get('assistant')==='1') query.set('assistant','1');
        return 'operation/?'+query+'#'+destination;
      }
      if (kind === 'operations') return '#preparation--'+id+'--cadrage';
    }
    const query = new URLSearchParams({op:id});
    if (kind === 'produits' && params.get('vue') === 'liste') query.set('vue','liste');
    return '#contenus--'+kind+'?'+query;
  }

  return {SB,HD,readDocs,suivi,target,example,canOpen,legacyInvitationOperation,checkAccess,
    organizationKey, organizationName, organizationId, organizations, selectedOrganization, selectOrganization};
})();
