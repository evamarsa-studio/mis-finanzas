// El nombre de la clave interna no se modifica al cambiar el título de una carpeta.
export const nombreGrupo=g=>g?.nombre_visible||g?.nombre||'';
export const claveGrupo=(tipo,grupo)=>JSON.stringify([tipo,grupo]);
export const mapaGrupos=datos=>new Map((datos.grupos_partidas||[]).map(g=>[claveGrupo(g.tipo,g.nombre),nombreGrupo(g)]));
export const etiquetaGrupo=(datos,tipo,grupo)=>mapaGrupos(datos).get(claveGrupo(tipo,grupo))||grupo;

// Interseca fechas de todos los niveles: una partida no puede estar vigente
// fuera de su grupo o subgrupo, aunque su propia fecha lo permita.
export function vigenciaPeriodo(nodos,desde,hasta){
 const lista=nodos.filter(Boolean);
 if(lista.some(n=>n.activa===false))return false;
 const inicios=lista.map(n=>n.fecha_inicio).filter(Boolean).sort(),fines=lista.map(n=>n.fecha_fin).filter(Boolean).sort();
 const inicio=inicios.at(-1),fin=fines[0];
 return (!inicio||!fin||inicio<=fin)&&(!inicio||inicio<=hasta)&&(!fin||fin>=desde);
}
export function jerarquiaPartida(datos,p){
 const g=(datos.grupos_partidas||[]).find(g=>g.tipo===p.tipo&&g.nombre===p.grupo);
 const s=(datos.subtipos_partidas||[]).find(s=>s.id===p.id_subtipo);
 return [g,s,p];
}
export const vigentePartidaEjercicio=(datos,p,anio)=>!anio||vigenciaPeriodo(jerarquiaPartida(datos,p),anio+'-01-01',anio+'-12-31');
export function vigentePartidaMes(datos,p,mes){
 const a=Number(mes.slice(0,4)),m=Number(mes.slice(5,7)),ultimo=new Date(Date.UTC(a,m,0)).getUTCDate();
 return vigenciaPeriodo(jerarquiaPartida(datos,p),mes,mes.slice(0,8)+String(ultimo).padStart(2,'0'));
}
