export const supportTypologies = {
  distribution: 'Distribution',
  plv: 'PLV magasin',
  publicite: 'Publicité',
  'digital-proprietaire': 'Digital propriétaire',
  'publicite-digitale': 'Publicité Digitale'
};

export const promoTypology = 'flux-promo';
export const matrixTypologies = {...supportTypologies,[promoTypology]:'Flux promo'};

export function isSupportTypology(value) {
  return typeof value === 'string' && Object.hasOwn(supportTypologies, value);
}

// Existing dossiers only carried a support name and a production family.
export function supportTypology(support) {
  if (support.typology===promoTypology || isSupportTypology(support.typology)) return support.typology;
  // The legacy Brico-déco ID and raw name are also used to locate the source
  // PDF. Its printed edition and the BigOne e-catalogue feed are independent.
  if (support.id==='bd-ecatalogue') return 'distribution';
  const name = [support.type, support.name].filter(Boolean).join(' ').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  if (/\b(iab|display|dooh|rtb|programmatique|sea|paid|sponsor\w*|ads)\b|publicite digitale/.test(name)) return 'publicite-digitale';
  if (/\b(ooh|presse|radio|cinema|television|tv)\b|affichage publicitaire|\b4\s*[x×]\s*3\b/.test(name)) return 'publicite';
  if (/\b(crm|sms|rcs|e-?mail|newsletter|story|carrousel)\b|e[ -]?catalogue|ecran|reseaux sociaux|site web/.test(name)) return 'digital-proprietaire';
  if (/\b(prospectus|tracts?|flyers?|depliants?|catalogues?|distribution)\b|boites? aux lettres/.test(name)) return 'distribution';
  if (/\bbannieres?\b/.test(name)) return 'publicite-digitale';
  if (/\b(plv|affiches?|vitrine|rayons?|akilux|kakemonos?)\b|tete de gondole/.test(name)) return 'plv';
  return support.family === 'numerique' ? 'digital-proprietaire' : 'plv';
}
