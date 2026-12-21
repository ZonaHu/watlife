import {createLife} from '../src/life/core.js'
import {RULES,DAY} from '../src/life/parallel.js'
import {readFileSync} from 'node:fs'
const places=JSON.parse(readFileSync('proof/places.json'))
for(const program of process.argv.slice(2)){
 const life=createLife({seed:RULES.seed,perCohort:20,places})
 life.join({program,name:'Lin'})
 let stage='',goal=false
 for(let i=0;i<247;i++){
   const p=life.player
   if(p.coop.stage!==stage){
    stage=p.coop.stage
    console.log(program,new Date(life.now).toISOString().slice(0,10),stage,p.coop.interviews,p.coop.job?.employer)
    if(life.jobs().open){
      const list=life.jobs().list
      console.log(list.map(j=>[j.id,j.employer,j.city,j.role].join('/')).join(' '))
      life.playerApply(list.at(-1).id)
    }
   }
   life.advance(86400)
 }
}
