import test from 'node:test'
import assert from 'node:assert/strict'
import {film, memories} from '../lib/film.js'
import compose from '../netlify/functions/compose.js'
import share from '../netlify/functions/share.js'
const item = {question:'When?',answer:'In June.'}
const chapter = {title:'June',text:'The night market.'}
const story = {title:'Rain',chapters:[chapter,chapter],closing:'One last walk.'}
test('two through five valid memories',()=>{
  for(const n of [0,1,6]) assert.equal(memories(Array(n).fill(item)),null)
  for(const n of [2,5]) assert.equal(memories(Array(n).fill(item)).length,n)
  for(const answer of ['  ',null,'a'.repeat(401)]) assert.equal(memories([item,{...item,answer}]),null)
})
test('sharing drops raw answers and arbitrary fields',()=>{
  assert.deepEqual(film({...story,answers:[item],chapters:[{...chapter,question:'secret'},chapter]}),story)
  assert.equal(film({...story,closing:''}),null)
})
test('bad requests stop before AI and storage',async()=>{
  const req = new Request('https://example.org/api/compose',{method:'POST',body:'{}',headers:{'Content-Type':'application/json'}})
  assert.equal((await compose(req.clone())).status,400)
  assert.equal((await share(req)).status,400)
  assert.equal((await share(new Request('https://example.org/api/share?id=bad'))).status,404)
})
