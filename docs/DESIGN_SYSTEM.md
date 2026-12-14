# BigOne Studio — référence visuelle

Références du 16 novembre et parcours mis à jour le 14 décembre 2026 pour la version 2026-12-14.4.

## Sources relues

| Document fourni | Utilisation |
| --- | --- |
| `BigOne_Studio_Demarche_Claude_Design_20261104.pdf` | p. 3 : quatre espaces ; p. 5 : dossier enrichi ; p. 6–7 : captures ; p. 9 : identité ; p. 10 : continuité du dossier |
| `BigOne_Studio_Architecture_4_espaces.html` | Navigation, surfaces, onglets, panneaux et tableaux ; extraction du logo et des trois polices intégrées |
| `BigOne_Studio_5_pistes_UI.html` | Hiérarchie du dossier, composition des supports, contexte distinct de l'espace de travail |
| `BIGONE_DESIGN_SYSTEM.md`, 22 septembre 2026 | Relevé documentaire BigOne/OneShop de Zeroheight : typographies, boutons, Lin, focus et états |

Références du relevé : [introduction](https://zeroheight.com/843cb8e73/p/118bab-introduction), [couleurs](https://zeroheight.com/843cb8e73/p/32ccbc-colors), [typographies](https://zeroheight.com/843cb8e73/p/0015e9-typography), [boutons](https://zeroheight.com/843cb8e73/p/14a1b3). Leur consultation directe n'a pas abouti pendant l'intervention : les valeurs proviennent des documents et des maquettes fournis, pas d'une vérification de la documentation en ligne actuelle.

`BigOne_direction_01_iteration.html` est une exploration de communication commerciale, pas la référence des composants de Studio.

## Valeurs et adaptations

| Élément | Application |
| --- | --- |
| Titres | Diagramm gras. H1 24/36 px, H3 16/24 px |
| Interface | Gilmer regular et bold originaux. Texte 14/24 px, boutons 14/21 px, petites légendes 11–12 px |
| Encre | `#111721` |
| Surfaces | Blanc `#FFFFFF`, Lin `#F5F5FB` |
| Séparateurs | `#E6E6EC` du HTML ; le brief arrondit à `#E6E6E6` |
| Texte secondaire | `#626571` |
| Cobalt | `#033FE2` : liens, focus, information |
| Violet | Accent `#8552F6`, petits textes `#7440DD` comme dans la maquette HTML, fond `#F4F0FF` |
| Boutons principaux | Fond noir, texte blanc, hauteur 40 px, rayon 4 px, marge intérieure horizontale 12 px. Cible tactile 44 px sur mobile |
| Statuts | Vert `#236842` / `#EAF5ED`, orange `#994D0C` / `#FFF4E6`, rouge `#B42336` / `#FFF0F2`, avec libellés |
| Composants | Bordures fines, arrondis 6–8 px ; ombre limitée aux modales et notifications |
| Icônes | SVG simples cohérents avec les repères des maquettes, sans framework ajouté |
| Thème | Clair explicite ; aucune bascule vers l'ancien thème cyan sombre |

Le violet de texte présente un contraste de 5,97:1 sur blanc et 5,33:1 sur violet pâle. Les dix couples de texte principaux testés dépassent 4,5:1. Ce contrôle ciblé n'est pas une certification d'accessibilité complète.

## Architecture

Le menu latéral est le seul emplacement des quatre espaces. Le bandeau conserve le logo Studio, l’organisation, les réglages, l’assistant, les notifications et le compte. Sur petit écran, le menu se réduit aux icônes et se déplie à la demande.

| Espace | Fonction |
| --- | --- |
| Pilotage | Le plan d’action commerciale donne accès aux opérations ouvertes. Le planning est replié à l’ouverture. Le lien `#pilotage` l’ouvre sur le même écran. Les actions prioritaires et le journal ont leurs propres volets. |
| Préparation | Informations et jalons, participants et engagements, supports à préparer. |
| Produits | Références, prix, versions éligibles et affectations. Le tableau croise les produits en lignes et les supports en colonnes. |
| Production | Supports et BAT, composition, relecture, version validée et flux. |

## Règles de continuité

- La liste des opérations garde le même ordre de colonnes dans le pilotage et les sélecteurs. La dernière colonne indique la phase, l’état du dossier ou la portée selon l’écran. La recherche reste visible. Le bouton de filtres indique le nombre de critères ou de tris actifs.
- Le sélecteur au-dessus du menu change d’opération dans la rubrique en cours. Les liens de démonstration restent distincts des dossiers partagés. Le parcours de production de Brico-déco conserve le paramètre `parcours=production` d’un écran à l’autre.
- Une fiche de magasin, de support ou de BAT remplace sa liste et offre un retour filtré. La fiche produit s’ouvre en dialogue. La matrice et l’atelier disposent d’un mode plein écran dont on sort avec Échap.
- La présence commerciale sur un support et le placement graphique sur une page restent indépendants. La matrice garde son adresse historique `#supports?vue=matrice`. La composition, les commentaires et la validation restent dans Production.
- L’administration reste sous la roue dentée et dépend des droits. Les anciennes URL du dossier et le mode classique conservent leurs fonctions. Les référentiels en consultation et les aperçus de recette sont signalés comme tels.
