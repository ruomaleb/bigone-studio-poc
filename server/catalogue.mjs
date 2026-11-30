// Presentation data for existing demonstration dossiers. Stored catalogue data takes precedence.
const assets = '../assets/brico-deco/';
const brico = {
  title: 'Catalogue Brico-déco',
  description: 'Édition Nanotera Levallois du 19 au 26 novembre 2022. Les pages 2 à 5 présentent les 21 références de l’offre d’origine.',
  pdf: assets + 'catalogue.pdf',
  commercial: {name:'Brico & Déco',theme:'brico-deco',image:assets+'ambiance-catalogue.webp'},
  pages: ['Couverture','Luminaires et miroir','Suspensions et spots','Esprit nature','Luminaires et LED','Dos de couverture']
    .map((label, index)=>({label,image:assets+'page-'+(index+1)+'.webp'}))
};
const original = {
  ...brico,
  originalProof: true,
  coverPages: [1,6],
  destinations: ['E-catalogue','Bonial','Shopfully'],
  editions: [['NT-V1-SUD','Sud','V1'],['NT-V1-OUEST','Ouest','V1'],['NT-V2-EST','Est','V2'],['NT-V3-NORD','Nord','V3']],
  homeOffers: ['bd-03','bd-01','bd-06','bd-04'],
  enrichments: [
    ['Les matières de Gaia','bd-03','Luminaires','Image','Ordinateur et mobile','Avant produit','Fiche offre','2027-01-19'],
    ['Poser la suspension','bd-01','Luminaires','Vidéo','Mobile','Après produit','Lien externe','2027-01-19'],
    ['Choisir son miroir','bd-06','Miroirs','Image','Ordinateur et mobile','Avant produit','Fiche offre','2027-01-25']
  ]
};
const rehearsal = {...brico, destinations:['E-catalogue','Bonial','Shopfully']};
const demoPublication = {planned:'2027-01-18', observed:'2027-01-20', receipt:'EC-001'};

const catalogueFixtures = {
  'bd-2704-deco': {'bd-ecatalogue': original}
};
const catalogueModels = {
  'brico-demo': {'bd-ecatalogue': rehearsal}
};

export function sourceCatalogue(state, support) {
  if (!support) return null;
  return support.sourceCatalogue ?? catalogueFixtures[state.op.id]?.[support.id]
    ?? catalogueModels[state.op.scenario]?.[support.id] ?? null;
}

export function operationCatalogue(state) {
  for (const support of state.supports) {
    const source = sourceCatalogue(state,support);
    if (source) return {support,source};
  }
  return null;
}

export function cataloguePublication(state, source) {
  return source?.publication ?? (state.kitFrame?.source === 'PAC-NANOTERA' && source?.originalProof ? demoPublication : null);
}

export function isDigitalCatalogue(support) {
  return support.type === 'E-catalogue' || /^e-catalogue\b/i.test(support.name);
}

export function productionSupportName(state,support) {
  return support.id === 'bd-ecatalogue' ? 'Catalogue imprimé ' + state.op.title : support.name;
}

const oldPackshots = {
  's49-08':'emmental', 's49-09':'cafe', 's49-05':'champagne'
};
export function sourceProductMedia(state, product) {
  if (state.op.id === 'bd-2704-deco' && /^bd-(0[1-9]|1[0-9]|2[01])$/.test(product.id)) {
    return [{kind:'image',url:assets+product.id+'.webp'}, {kind:'logo',url:assets+'logo-catalogue.webp',label:'Logo Nanotera'}];
  }
  const packshot = state.op.id === 'u-2649-pbs' && oldPackshots[product.id];
  return packshot ? [{kind:'image',url:'../assets/produits/'+packshot+'.webp'}] : [];
}

export function productFamily(state, product) {
  if (product.family) return product.family;
  if (operationCatalogue(state)?.source === original || state.op.scenario === 'brico-demo') {
    const name=product.name.toLocaleLowerCase('fr');
    if (name.includes('miroir')) return 'Miroirs';
    if (name.includes('ampoule')) return 'Ampoules LED';
    if (product.rayon === 'Bricolage') return 'Luminaires';
  }
  return product.rayon || 'Sans rayon';
}
