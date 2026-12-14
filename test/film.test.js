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
  const kept = film({...story,answers:[item],chapters:[{...chapter,question:'secret'},chapter]})
  assert.deepEqual(kept,{...story,chapters:[{...chapter,scene:'kitchen'},{...chapter,scene:'town'}]})
  assert.equal(film({...story,closing:''}),null)
})
test('scenes, credits and director are checked, and older films still open',()=>{
  const full = film({...story,tagline:'One line.',director:'Ada',places:['Lagos',''],
    chapters:[{...chapter,scene:'rain'},{...chapter,scene:'<script>'}],
    cast:[{name:'Mara',role:'The One Who Stayed'},{name:'',role:'x'},{name:'Jo'}]})
  assert.deepEqual(full.chapters.map(c=>c.scene),['rain','town'])
  assert.deepEqual(full.cast,[{name:'Mara',role:'The One Who Stayed'},{name:'Jo',role:''}])
  assert.deepEqual(full.places,['Lagos'])
  assert.equal(full.tagline,'One line.')
  assert.equal(full.director,'Ada')
  assert.equal('cast' in film(story),false)
})
test('bad requests stop before AI and storage',async()=>{
  const req = new Request('https://example.org/api/compose',{method:'POST',body:'{}',headers:{'Content-Type':'application/json'}})
  assert.equal((await compose(req.clone())).status,400)
  assert.equal((await share(req)).status,400)
  assert.equal((await share(new Request('https://example.org/api/share?id=bad'))).status,404)
})

test('older five-chapter films use all five paintings', () => {
  const old = film({ title: 'T', closing: 'C', chapters: [1, 2, 3, 4, 5].map((n) => ({ title: `t${n}`, text: 'words' })) })
  assert.deepEqual(old.chapters.map((c) => c.scene), ['kitchen', 'town', 'rain', 'sea', 'shore'])
})

test('a line that runs long is shortened at a word, not rejected', () => {
  const long = 'quiet '.repeat(150).trim()
  const kept = film({ title: 'T', closing: 'C', chapters: [{ title: 'a', text: long }, { title: 'b', text: 'ok' }] })
  assert.ok(kept)
  assert.ok(kept.chapters[0].text.length <= 640)
  assert.ok(kept.chapters[0].text.endsWith('quiet…'))
})
