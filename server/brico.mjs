import {promoProducts} from './promo-flows.mjs?v=20261129.8';
// Commercial references already present in the Studio PIM, keyed to the supplied catalogue.
export const bricoId = 'bd-2704-deco';
export const isBricoDemo = s => s.op.scenario === 'brico-demo';
export const catalogueId = 'bd-ecatalogue';
export const bonialId='bd-bonial';
export const bricoBonial=s=>s.flows.find(f=>f.id===bonialId)||s.flows.find(f=>/\bbonial\b/i.test(f.name));
export function missingBonialUnit(s,flow) {
  if((s.op.id!==bricoId && !isBricoDemo(s)) || !flow || bricoBonial(s)?.id!==flow.id)return null;
  return promoProducts(s,flow.v,flow.name).find(p=>p.id==='bd-03' && !p.pack?.trim());
}
export const catalogueUrl = 'https://ruomaleb.github.io/bigone-studio-poc/assets/brico-deco/catalogue.pdf';
export const bricoVersions = [
  {id:'V1', name:'Version classique', desc:'Les 17 luminaires et miroirs des pages 2 à 5.'},
  {id:'V2', name:'Version large', desc:'Les 21 références du catalogue Brico-déco.'},
  {id:'V3', name:'Version restreinte', desc:'Les quatre ampoules LED de la page 5.'}
];
const oldBricoNames = {V1:'Luminaires et miroirs', V2:'Catalogue intégral', V3:'Ampoules LED'};
export const usesBricoVersions = s => s.op.id === bricoId || isBricoDemo(s);
export function updateBricoVersionNames(s) {
  for (const version of s.config.versions) {
    const reference = bricoVersions.find(v => v.id === version.id);
    if (reference && version.name === oldBricoNames[version.id] && version.desc === reference.desc) version.name = reference.name;
  }
}
export function displayVersions(s) {
  const versions = s.config.versions;
  return usesBricoVersions(s) ? ['V3', 'V1', 'V2'].flatMap(id => versions.filter(v => v.id === id)) : versions;
}
export function versionLabel(s, id) {
  const version = s.config.versions.find(v => v.id === id);
  return version?.name || id;
}
export function versionOptions(s) {
  return displayVersions(s).map(v => [v.id, v.name || v.id]);
}
const references = [
  ["bd-01","SUSPENSION ZÉLIE",39.99,2,"Forme conique en métal filaire peint et cannage. Pavillon en métal assorti. Coloris noir. Ø40 cm. H. 8,5 cm Fonctionne avec une ampoule de type E27, non fournie"],
  ["bd-02","LAMPADAIRE ZÉLIE",56.99,2,"Base ronde en métal. Abat-jour conique en métal filaire peint et cannage naturel. Coloris noir. L. 30 cm x P. 35 cm x H. 160,5 cm Fonctionne avec une ampoule de type E27, non fournie"],
  ["bd-03","LAMPE À POSER GAIA",12.5,2,"Lampe en céramique mat. Abat-jour cylindre en lin HOME Ø 16 cm. H. 26 cm Fonctionne avec une ampoule de type E14. d'une puissance de 40W non fournie Existe en blanc ou terracotta"],
  ["bd-04","SUSPENSION SABAJOU",39.99,2,"Empilement conique en tissu imprimé et raphia. Coloris : sabajou/naturel. Ø 38 cm. H. 21 cm Fonctionne avec une ampoule de type E27, non fournie"],
  ["bd-05","MIROIR À SUSPENDRE BÉA",22.5,2,"En plastique Dim. 30 x 120 cm. Existe en blanc, noir ou argent"],
  ["bd-06","MIROIR NINA",19.99,3,"En métal. Ø40 cm"],
  ["bd-07","SUSPENSION CONRAD",55,3,"Suspension réglette 3 lumières style industriel. Base rectangulaire en bois certifié FSC. Fonctionne avec une ampoule de type E27, d'une puissance de 60W non fournie."],
  ["bd-08","SUSPENSION FORME NASSE",35.99,3,"En cordelette de papier tressée à la main. Ø 38 cm. H. 36 cm Fonctionne avec une ampoule de type E27, d'une puissance de 15W non fournie Existe en applique à 24,90 €"],
  ["bd-09","SPOT HUDSON",72.5,3,"Spot 3 ampoules base carrée en métal effet bois. Abat-jour en métal peint. Têtes orientables. Coloris : noir mat/bois foncé. L. 68 cm x P. 21 cm x H. 18 cm Fonctionne avec des ampoules de type E27, d'une puissance de 15W non fournies. Existe en 1 spot à 24,90€ et en 2 spots à 46,90€"],
  ["bd-10","SPOT THÉO",22.5,3,"Spot 3 ampoules base ronde avec cache douille en métal peint effet bois. Têtes orientables. Coloris chêne/noir mat. IP20 Fonctionne avec des ampoules de type GU10, d'une puissance de 5W non fournies. Existe en 1 spot à 9,50€ et en 2 spots à 18,90€"],
  ["bd-11","LAMPE À POSER VÉNUS",74.99,4,"Lampe en effet crépi. Abat-jour cylindrique en raphia bordé noir. Ø 30 cm. H. 64,5 cm Fonctionne avec une ampoule de type E27, d'une puissance de 40W non fournie"],
  ["bd-12","SUSPENSION KAMI",14.99,4,"Suspension en bambou naturel Ø 30 cm. H. 27,5 cm Fonctionne avec une ampoule de type E27 non fournie."],
  ["bd-13","SUSPENSION BANA",124.5,4,"Suspension 3 lumières forme tambour. Ø78 cm. Fonctionne avec 3 ampoules de type E27 non fournies"],
  ["bd-14","MIROIR LORELY",19.99,4,"En bois. Dim. 35 x 125 cm Existe en blanc ou argent"],
  ["bd-15","LAMPE BALLON",20.5,5,"Ø22 cm Puissance max: 7W Flux lumineux: 600 lumens LED intégrées"],
  ["bd-16","PLAFONNIER BALLON",18.99,5,"Puissance max: 12W Flux lumineux: 1000 lumens LED intégrées"],
  ["bd-17","PLAFONNIER MAIA",44.99,5,"Ø 33 cm Multicolore Puissance max: 10W Flux lumineux: 1100 lumens LED intégrées"],
  ["bd-18","AMPOULE LED ÉDITION FANTASTIC COLORS",11.99,5,"Puissance max: 5W Flux lumineux: 470 lumens Culot E27 Verre clair"],
  ["bd-19","AMPOULE LED INNER GLOW ÉDITION",14.99,5,"Puissance max: 3,5W Flux lumineux: 80 lumens Culot E27 Verre fumé"],
  ["bd-20","AMPOULE LED INNER GLOW ÉDITION HELIX",14.5,5,"Puissance max: 3,5W Flux lumineux: 180 lumens Culot E27 Doré"],
  ["bd-21","AMPOULE LED",24.99,5,"1879 ÉDITION Puissance max: 4W Flux lumineux: 130 lumens Culot E27 Verre fumé"]
];
export function bricoProducts() {
  return references.map(([id, name, price, page, description], i) => ({
    id, name, price, page, description, brand:'Nanotera', rayon:'Bricolage', pack:'', note:'',
    versions: i < 17 ? ['V1','V2'] : ['V2','V3']
  }));
}

// Draft preparation briefs for the Brico-déco demonstration and recording template.
export const bricoPreparationSupports = [
  {id:'affiche-a1', typology:'plv', name:'Affiche A1 · Vitrine', format:'594 × 841 mm · portrait', products:['bd-03','bd-01'],
    note:'Accroche de l’opération, visuel principal et prix. Reprendre la période commerciale du dossier.'},
  {id:'affiche-a2', typology:'plv', name:'Affiche A2 · Tête de gondole', format:'420 × 594 mm · portrait', products:['bd-02','bd-03'],
    note:'Mettre en avant la sélection luminaires, avec prix et référence lisibles à distance.'},
  {id:'affiche-a3', typology:'plv', name:'Affiche A3 · Rayon', format:'297 × 420 mm · portrait', products:['bd-06','bd-05'],
    note:'Présenter la sélection miroirs et le repère de rayon.'},
  {id:'cache-bord', typology:'plv', name:'Cache-bord de rayon', format:'1 000 × 40 mm · bandeau', products:['bd-03'],
    note:'Prévoir la lecture sur une bande étroite. Confirmer la longueur de tablette avant fabrication.'},
  {id:'stop-rayon', typology:'plv', name:'Stop-rayon', format:'150 × 150 mm · carré', products:['bd-03'],
    note:'Une offre, un visuel et le prix. Confirmer la fixation avant fabrication.'},
  {id:'akilux', typology:'plv', name:'Panneau Akilux · Entrée magasin', format:'1 200 × 800 mm · paysage', products:['bd-01','bd-03'],
    note:'Préparer l’affichage extérieur avec l’accroche et les dates. Confirmer le support et la fixation avec le magasin.'},
  {id:'ecran-magasin', typology:'digital-proprietaire', name:'Affichage digital · Écran magasin', format:'1 920 × 1 080 px · 16:9', digital:true, products:['bd-03','bd-01'],
    note:'Composer une accroche et des prix lisibles à distance pour les écrans en magasin.'},
  {id:'crm-carre', typology:'digital-proprietaire', name:'Vignette CRM · Carrée', format:'600 × 600 px · 1:1', digital:true, products:['bd-03'],
    note:'Vignette produit pour un bloc éditorial du CRM. Prévoir un lien vers l’offre.'},
  {id:'crm-paysage', typology:'digital-proprietaire', name:'Vignette CRM · Paysage', format:'1 200 × 628 px · paysage', digital:true, products:['bd-02','bd-06'],
    note:'Visuel d’en-tête CRM. Garder l’accroche lisible sur mobile.'},
  {id:'iab-300x250', typology:'publicite-digitale', name:'Bannière IAB · 300 × 250', format:'300 × 250 px · rectangle', digital:true, products:['bd-03'],
    note:'Mettre en avant une offre et un appel à consulter l’opération.'},
  {id:'iab-728x90', typology:'publicite-digitale', name:'Bannière IAB · 728 × 90', format:'728 × 90 px · horizontal', digital:true, products:['bd-01'],
    note:'Accroche courte, produit et appel à l’action sur une ligne.'},
  {id:'iab-160x600', typology:'publicite-digitale', name:'Bannière IAB · 160 × 600', format:'160 × 600 px · vertical', digital:true, products:['bd-02'],
    note:'Répartir le visuel et le texte sur la hauteur en conservant les marges latérales.'},
  {id:'iab-300x600', typology:'publicite-digitale', name:'Bannière IAB · 300 × 600', format:'300 × 600 px · vertical', digital:true, products:['bd-03','bd-06'],
    note:'Préparer une composition verticale avec un produit principal et une offre complémentaire.'},
  {id:'iab-320x50', typology:'publicite-digitale', name:'Bannière IAB · 320 × 50', format:'320 × 50 px · mobile', digital:true, products:['bd-03'],
    note:'Privilégier le nom de l’opération et un appel à l’action lisible en petit format.'},
  {id:'story', typology:'digital-proprietaire', name:'Story · Réseaux sociaux', format:'1 080 × 1 920 px · 9:16', digital:true, products:['bd-03','bd-01'],
    note:'Déclinaison verticale. Garder le prix et l’accroche à distance des commandes de l’application.'},
  {id:'carrousel', typology:'digital-proprietaire', name:'Carrousel · Réseaux sociaux', format:'1 080 × 1 080 px · 4 cartes', digital:true, pages:4,
    products:['bd-03','bd-01','bd-02','bd-06'],
    note:'Une référence par carte. Introduire l’opération sur la première carte et inviter à consulter le catalogue sur la dernière.'}
];
