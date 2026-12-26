import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createBody} from '../src/film/body.mjs'
for(const mode of ['idle','walk','run','guard','strike']){
 test(mode+' keeps leg lengths fixed and support foot grounded',()=>{
  const {root,pose,limbs}=createBody()
  const heights=[]
  for(let i=0;i<120;i++){
   pose(mode,i/60)
   root.updateMatrixWorld(true)
   const feet=limbs.map(({hip,knee,ankle})=>{
    const [h,k,a]=[hip,knee,ankle].map(n=>n.getWorldPosition(new Vector3()))
    assert.ok(Math.abs(h.distanceTo(k)-.43)<1e-6)
    assert.ok(Math.abs(k.distanceTo(a)-.43)<1e-6)
    return a.y
   })
   assert.ok(Math.abs(Math.min(...feet)-.08)<.001)
   heights.push(Math.max(...feet))
  }
  if(['run','walk'].includes(mode))assert.ok(Math.max(...heights)>.18)
 })
}
