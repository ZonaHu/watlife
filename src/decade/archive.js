// A forecast is a snapshot of a single campus life. Saving another never
// changes the active life or rewinds another timeline. The demo has its own key.
import {replay,years} from './model.js'
const key='watlife-decade-demo-v1'
export function archive(book,demo,storage){
 let raw=null,samples=[],error=false
 if(demo){
  try{
   raw=storage.getItem(key)
   samples=raw?JSON.parse(raw):[]
   if(!Array.isArray(samples))throw Error()
  }catch{error=true;samples=[]}
 }
 function all(){
  const list=demo?[{id:0,decades:samples}]:book.lines
  return list.flatMap(l=>(Array.isArray(l.decades)?l.decades:[]).flatMap((item,index)=>{
   try{
    if(item.v!==1||item.picks.length!==years||!['preview','real','demo'].includes(item.from.mode))return []
    return [{...item,id:l.id,index,state:replay(item.from,item.picks)}]
   }catch{return []}
  }))
 }
 function keep(from,picks){
  if(picks.length!==years||demo!==(from.mode==='demo'))return false
  const item={v:1,from:{...from},picks:[...picks]}
  const own=demo?samples:book.current.decades||[]
  if(!Array.isArray(own))return false
  if(own.some(a=>JSON.stringify(a)===JSON.stringify(item)))return true
  if(!demo)return book.update({decades:[...own,item]})
  try{
   if(error||storage.getItem(key)!==raw)return false
   const next=JSON.stringify([...own,item])
   storage.setItem(key,next)
   samples=[...own,item];raw=next
   return true
  }catch{return false}
 }
 return {all,keep}
}
