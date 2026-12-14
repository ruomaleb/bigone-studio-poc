import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {bricoExample,mutate} from '../server/model.mjs';
import {creativeSelection} from '../operation/creative-selection.mjs';

const s = bricoExample();
const catalogue = s.supports.find(x=>x.id==='bd-ecatalogue');
const story = s.supports.find(x=>x.id==='bd-prepa-story');
const gaia = s.products.find(p=>p.id==='bd-03');
const read = async x=>JSON.parse(await creativeSelection(s,x).blob.text()).products;
const remove = x=>mutate(s,'supportAssignments',{changes:[{id:x.id,remove:[gaia.id],add:[]}]},null);
const original = await read(story);
assert.deepEqual(original.map(p=>p.sku),story.products);
assert.equal(original[0].price,12.5);
assert.equal(original[0].studioPage,1);
assert.equal(original[0].image,'https://ruomaleb.github.io/bigone-studio-poc/assets/brico-deco/bd-03.webp');
assert.equal((await read(catalogue)).find(p=>p.sku===gaia.id).studioPage,2);
remove(catalogue);
assert.deepEqual(await read(story),original);
assert(!(await read(catalogue)).some(p=>p.sku===gaia.id));
const oldStory = structuredClone(story);
story.unplaced=[gaia.id];
const waiting = (await read(story))[0];
assert.equal(waiting.studioPlacement,'À placer');
assert.equal(waiting.studioPage,undefined);
assert.equal(waiting.image,original[0].image);
delete story.unplaced;

// CREATIVE_DIST=/chemin/vers/Creative/dist node tests/creative-selection.mjs
// Les vérifications croisées n'installent pas Creative dans ce dépôt public.
if (process.env.CREATIVE_DIST) {
  const load = file => import(pathToFileURL(resolve(process.env.CREATIVE_DIST,file)));
  const {parseCatalog,mergeCatalog} = await load('catalog.js');
  const {refreshSelection} = await load('import-selection.js');
  const {createProject} = await load('engine.js');
  const {validateProject} = await load('storage.js');
  async function replace(project,x) {
    const data=await parseCatalog(await creativeSelection(s,x).blob.text());
    assert.deepEqual(data.errors,[]);
    assert.deepEqual(data.products.map(p=>p.sku),x.products);
    return validateProject(refreshSelection(project,mergeCatalog([],[],data),data,true));
  }
  for (const x of s.supports) await replace(createProject(-1),x);
  const project = await replace(createProject(-1),story);
  assert.equal(project.products[0].studioPage,1);
  assert.equal(project.products[0].image,original[0].image);
  project.series = {skus:[...story.products]};
  project.assortment = {list:[...story.products],density:4};
  remove(story);
  const updated = await replace(project,story);
  assert.deepEqual(updated.series.skus,['bd-01']);
  assert.deepEqual(updated.assortment.list,['bd-01']);
  assert.equal(updated.sku,'bd-01');
  console.log('Import Creative vérifié sur '+s.supports.length+' supports et remplacement de la sélection Story.');
} else remove(story);

assert.deepEqual((await read(oldStory)).map(p=>p.sku),['bd-01']);
const remaining = s.products.find(p=>p.id==='bd-01');
remaining.media = [{kind:'image',url:'https://example.org/dam/private.webp?signature=private'}];
remaining.note = 'private';
s.op.contact = 'private';
assert(!(await creativeSelection(s,story).blob.text()).includes('private'));
remaining.price = null;
assert.throws(()=>creativeSelection(s,story),/prix national/);
remaining.price = 1.99;
story.scope='V3';
assert.throws(()=>creativeSelection(s,story),/assortiment/);
story.scope='Toutes';
story.syncConflict='Source à revoir';
assert.throws(()=>creativeSelection(s,story),/conflit/);
delete story.syncConflict;
story.products=[];
assert.throws(()=>creativeSelection(s,story),/au moins un produit/);
assert.throws(()=>creativeSelection(s,{id:'unknown'}),/introuvable/);
console.log('Sélection propre au support, retrait, placement, confidentialité et erreurs vérifiés.');
