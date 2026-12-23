// Numeric results are replay inputs. Reading a ranking never draws campus RNG.
export const limits={goose:3,desk:2,spice:10,link:4};
export function validResult(id,n){
  return Object.hasOwn(limits,id)&&Number.isInteger(n)&&n>=0&&n<=limits[id];
}
export function validRanks(ids){
  return Array.isArray(ids)&&ids.length<=8&&new Set(ids).size===ids.length&&ids.every(i=>Number.isInteger(i)&&i>=0&&i<8);
}
// The ranking form: one entry per interview, 1 to 10, with 0 for Not Interested.
export function validMarks(marks){
  return Array.isArray(marks)&&marks.length>0&&marks.length<=8&&marks.every(n=>Number.isInteger(n)&&n>=0&&n<=10);
}
export function alternative(id,n){
  return ({goose:3,desk:n?0:2,link:n?0:4,spice:n>4?1:9})[id];
}
export function outcome(id,n,en){
  if(id==='spice')return en?n+' lines':n+' 道辣酱';
  const names={
    goose:[['被鹅拦住','Caught'],['险胜大鹅','Close escape'],['完美脱身','Clean escape'],['绕开鹅群','Take the detour']],
    desk:[['回宿舍','Go home'],['普通座位','Regular desk'],['靠窗充电','Window + power']],
    link:[['全程室内','All indoors'],['吹风 1 段','1 cold leg'],['吹风 2 段','2 cold legs'],['吹风 3 段','3 cold legs'],['走室外','Walk outside']]
  };
  return names[id][n][Number(en)];
}
