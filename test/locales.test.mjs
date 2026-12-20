import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packs} from '../scripts/lib/i18n.mjs'
import {ARCHETYPES} from '../scripts/lib/archetypes.mjs'
import {renderPosterSvg,wrap} from '../scripts/lib/template.mjs'
test('34 localized types fit the two poster formats in all seven locales',()=>{
  assert.equal(Object.keys(ARCHETYPES).length,34)
  for(const lang of ['en','zh','zh-Hant','ja','ko','es','pt-BR']){
    assert.ok(packs[lang].save)
    for(const {mode,code,name,tagline,defaultKryptonite} of Object.values(ARCHETYPES)){
      for(const names of [name,tagline,defaultKryptonite])assert.ok(names[lang]?.trim(),lang+code)
      for(const ratio of ['3:4','9:16']){
        const svg=renderPosterSvg({lang,[mode]:{code,commentary:tagline[lang],moment:defaultKryptonite[lang]}},{lang,mode,ratio})
        assert.doesNotMatch(svg.replace(/data:image[^"]+/g,""),/…|undefined|NaN/,lang+code)
      }
    }
  }
  assert.deepEqual(wrap('café mañana',20,87,5).map(x=>x.trim()),['café','mañana'])
})
