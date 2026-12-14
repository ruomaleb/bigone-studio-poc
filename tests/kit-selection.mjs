import assert from 'node:assert/strict';
import {blank,bricoExample,forRole,mutate} from '../server/model.mjs';
import {currentProof,initPilot,kitColumns,kitDemand,setKitSelection,storeKits} from '../server/kit.mjs';

const pilot=()=>initPilot(bricoExample(),blank);
const gaia='bd-03';
const s=pilot();
const [,shop,local]=s.stores;
const act=(action,p={})=>mutate(s,action,p,null);
const columns=()=>kitColumns(s);
const demand=()=>kitDemand(s).outputs;
const current=(format)=>demand().find(o=>o.spec.format===format);
// Synthetic render metadata only. The PNG bytes and archive are covered in pilot-interface.cjs.
function makeProof({spec,signature,shops}){
  const id=crypto.randomUUID();
  const proof={id,spec,signature,shops:shops.map(t=>t.id),name:id+'.png',revision:(spec.formatRevision||0)+1,notes:[]};
  s.kit.proofs.push(proof);
  return proof;
}

assert.deepEqual(kitColumns(bricoExample()),[]);
assert.deepEqual(columns().map(c=>[c.id,c.kitFormat,c.products]),[
  ['kit:carre','carre',[gaia]],['kit:vertical','vertical',[gaia]]
]);
assert.equal(setKitSelection(s,columns()[0],[gaia]),false);
assert.throws(()=>setKitSelection(s,columns()[0],['bd-01']),{status:422});
assert.throws(()=>setKitSelection(s,{id:'kit:inconnu',kitFormat:'inconnu'},[]),{status:422});
const orphan=pilot();
orphan.products.find(p=>p.id===gaia).versions=[];
assert.throws(()=>setKitSelection(orphan,kitColumns(orphan)[0],[gaia]),{status:422});

const square=makeProof(current('carre')), vertical=makeProof(current('vertical'));
assert(!Object.hasOwn(square.spec,'formatRevision'));
for (const {id} of [square,vertical]) act('kit-approve',{id});
act('kit-deliver');
const history=structuredClone(s.kit.deliveries[0]);
assert.equal(storeKits(s,shop.id)[0].files.length,2);
assert(setKitSelection(s,columns()[0],[]));
assert.deepEqual(demand().map(o=>o.spec.format),['vertical']);
assert.deepEqual(forRole(s,shop.id).kitOptions.formats,['vertical']);
assert.deepEqual(storeKits(s,shop.id)[0].files.map(f=>f.id),[vertical.id]);
assert.deepEqual(columns()[0].obsoleteProducts,[gaia]);
assert.equal(currentProof(s.kit,square.signature),undefined);
assert.throws(()=>act('kit-approve',{id:square.id}),/archivée/);
act('kit-deliver');
assert.deepEqual(s.kit.deliveries.at(-1).files.map(f=>f.id),[vertical.id]);
assert.equal(setKitSelection(s,columns()[0],[]),false);
assert(setKitSelection(s,columns()[0],[gaia]));
assert.notEqual(current('carre').signature,square.signature);
assert.equal(current('vertical').signature,vertical.signature);
assert.equal(columns()[1].state,'Validé');
assert.equal(currentProof(s.kit,current('carre').signature),undefined);
assert.throws(()=>act('kit-deliver'),/BAT validé/);
assert.throws(()=>act('kit-approve',{id:square.id}),/archivée/);
const renewed=makeProof(current('carre'));
assert.throws(()=>act('kit-deliver'),/BAT validé/);
act('kit-approve',{id:renewed.id});
act('kit-deliver');
assert.deepEqual(s.kit.deliveries.at(-1).files.map(f=>f.id),[renewed.id,vertical.id]);
assert.deepEqual(s.kit.deliveries[0],history);
assert(!storeKits(s,shop.id).some(d=>d.files.some(f=>f.id===square.id)));
assert.equal(s.kit.proofs.length,3);

// A local price should remove the old files for that shop only.
s.replies[local.id].prices={[gaia]:10.9};
assert.equal(storeKits(s,local.id).length,0);
assert.equal(storeKits(s,shop.id).at(-1).files.length,2);
const pending=makeProof(demand().find(o=>o.spec.cents===1090 && o.spec.format==='carre'));
for(const col of columns())setKitSelection(s,col,[]);
assert.equal(demand().length,0);
assert.equal(storeKits(s,shop.id).length,0);
assert.throws(()=>act('kit-approve',{id:pending.id}),/archivée/);
assert.throws(()=>act('kit-deliver'),/Complétez la demande/);
assert.deepEqual(s.kit.deliveries[0],history);

// The matrix can change a pilot format without involving the catalogue.
const matrix=pilot();
const edit=changes=>mutate(matrix,'supportAssignments',{changes},null);
const original=structuredClone(matrix);
const catalog={id:matrix.supports[0].id,remove:[gaia],add:[]};
const deselect={id:'kit:carre',remove:[gaia],add:[]};
assert.throws(()=>edit([catalog,deselect,{id:'kit:vertical',remove:[gaia],add:['bd-02']}]),/éligible du kit/);
assert.deepEqual(matrix,original);
assert(edit([catalog]));
assert.deepEqual(kitDemand(matrix).outputs,kitDemand(original).outputs);
assert(edit([deselect]));
assert.equal(edit([deselect]),false);
assert.deepEqual(kitDemand(matrix).outputs.map(o=>o.spec.format),['vertical']);
assert(edit([{id:'kit:carre',remove:[],add:[gaia]}]));
assert.equal(kitDemand(matrix).outputs.length,2);
assert(!matrix.supports[0].products.includes(gaia));
console.log('PASS kit numérique, éligibilité, deux formats indépendants, nouveau BAT ciblé, archives et accès magasin.');
