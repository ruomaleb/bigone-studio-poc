import assert from 'node:assert/strict';
import {bricoExample,mutate} from '../server/model.mjs';
import {compose,posterLayout} from '../server/edition.mjs';
import {refreshPosters} from '../server/poster-sync.mjs';

const gaia='bd-03', zelie='bd-02';
function scenario(products=[gaia,zelie]) {
  const s=bricoExample(), parent=s.supports[0];
  const poster=(id,mode)=>({
    id,scope:'Toutes',pages:products.length,products:[...products],...posterLayout(s,products),
    posterSource:{id:parent.id,page:2,products:[...products],mode}
  });
  const target=poster('cible','sync'), copy=poster('libre','copy'), legacy=poster('ancien');
  s.supports.push(target,copy,legacy);
  const untouched=structuredClone([copy,legacy]);
  function apply(action,edit,changed=true) {
    const before=structuredClone(s);
    edit();
    assert.deepEqual(refreshPosters(s,before,action),changed ? [target.id] : []);
    assert.deepEqual([copy,legacy],untouched);
    const after=structuredClone(s);
    assert.deepEqual(refreshPosters(s,after,action),[]);
    assert.deepEqual(s,after);
  }
  return {s,parent,target,apply};
}

{
  const {s,parent,target,apply}=scenario();
  apply('layout',()=>{parent.useByPage['bd-06']=2;},false);
  apply('layout',()=>{parent.unplaced=[gaia];});
  assert.deepEqual(target.products,[zelie]);
  assert.deepEqual(target.posterSource.products,[gaia,zelie]);
  assert.deepEqual(target.layout[zelie],{page:1,x:10,y:22,w:80,h:62});
  assert(target.textBlocks.every(b=>b.page===1));
  assert.equal(target.pages,1);
  apply('layout',()=>{parent.unplaced=[];parent.useByPage[gaia]=3;},false);
  apply('layout',()=>{parent.useByPage[gaia]=2;});
  assert.deepEqual(target.products,[gaia,zelie]);
  assert.deepEqual(target.useByPage,{[gaia]:1,[zelie]:2});
  assert.equal(compose(s,target).blocks.filter(b=>b.kind==='product').length,2);
  assert.equal(target.syncConflict,undefined);
  apply('supportAssignments',()=>{target.products=[gaia];});
  assert.deepEqual(target.posterSource.products,[gaia]);
  apply('layout',()=>{parent.useByPage[zelie]=4;},false);
  apply('layout',()=>{parent.useByPage[zelie]=2;},false);
  assert.deepEqual(target.products,[gaia]);
}
{
  const {s,parent,target,apply}=scenario([gaia]);
  apply('supportAssignments',()=>{parent.products=parent.products.filter(id=>id!==gaia);});
  assert.deepEqual(target.products,[]);
  assert.match(target.syncConflict,/Aucun produit suivi/);
  apply('layout',()=>{parent.products.push(gaia);});
  assert.equal(target.syncConflict,undefined);
  assert.deepEqual(target.products,[gaia]);
  target.scope='V1';
  const product=s.products.find(p=>p.id===gaia);
  apply('product',()=>{product.versions=['V2'];target.products=[];});
  assert.deepEqual(target.posterSource.products,[gaia]);
  apply('product',()=>{product.versions=['V1','V2'];});
  assert.deepEqual(target.products,[gaia]);
  apply('layout',()=>{target.products=[];});
  assert.deepEqual(target.posterSource.products,[]);
  apply('supportAssignments',()=>{target.products=['bd-01'];});
  assert.deepEqual(target.posterSource.products,['bd-01']);
}
{
  const {parent,target,apply}=scenario();
  target.textBlocks[0].name='Réservé aux porteurs de carte';
  target.imageBlocks=[{id:'visuel',page:1,name:'Décor'}];
  target.layout[zelie].x=16;
  target.layout[gaia].w=65;
  const original=structuredClone([target.textBlocks,target.imageBlocks,target.layout[zelie]]);
  apply('layout',()=>{parent.useByPage[gaia]=3;});
  assert.deepEqual([target.textBlocks,target.imageBlocks,target.layout[zelie]],original);
  assert.match(target.syncConflict,/personnalisée/);
  assert.deepEqual(target.products,[zelie]);
  apply('layout',()=>{parent.useByPage[gaia]=2;});
  assert.equal(target.layout[gaia].w,65);
  assert.equal(target.syncConflict,undefined);
  assert.equal(target.posterSource.suspended,undefined);
  assert.deepEqual([target.textBlocks,target.imageBlocks,target.layout[zelie]],original);
}
{
  const {target,apply}=scenario();
  assert.throws(()=>apply('supportAssignments',()=>{target.products.push('bd-06');}),/page source/);
  const three=scenario([gaia,zelie,'bd-01']);
  three.apply('layout',()=>{three.parent.unplaced=[gaia];});
  assert.throws(()=>three.apply('layout',()=>{three.target.products.push('bd-04');}),/Trois produits/);
}
{
  const s=bricoExample(), source=s.supports[0];
  const act=(action,payload)=>mutate(s,action,payload,null);
  const create={id:source.id,page:2,products:[gaia]};
  act('derivePosters',create);
  const copy=s.supports.at(-1);
  act('derivePosters',{...create,mode:'sync'});
  const linked=s.supports.at(-1);
  assert.notEqual(copy.id,linked.id);
  const snapshot=structuredClone(s);
  assert.throws(()=>act('supportAssignments',{changes:[
    {id:source.id,remove:[gaia],add:[]},
    {id:linked.id,remove:[],add:['bd-06']}
  ]}),/page source/);
  assert.deepEqual(s,snapshot);
  act('layout',{id:source.id,block:gaia,step:'unplace'});
  assert(source.products.includes(gaia));
  assert.deepEqual(copy.products,[gaia]);
  assert.deepEqual(linked.products,[]);
  assert.throws(()=>act('submitBrief',{id:linked.id}),/Aucun produit suivi/);
  act('layout',{id:source.id,block:gaia,step:'place',page:2,x:12,y:14,w:24,h:28});
  assert.deepEqual(linked.products,[gaia]);
  assert(!linked.syncConflict && !linked.awaitingReplacement);
  act('detachPoster',{id:linked.id});
  act('supportAssignments',{changes:[{id:source.id,remove:[gaia],add:[]}]});
  assert.deepEqual(linked.products,[gaia]);
  assert.deepEqual(copy.products,[gaia]);
}
console.log('PASS affiches A1, copies, suivi sur option, retour, décochage durable, assortiment, personnalisation et contrôles.');
