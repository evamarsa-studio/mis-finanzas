import {mapaGrupos,claveGrupo} from '../../utilidades/clasificacion.js';
// La agrupación visual no cambia las partidas, los importes ni sus reglas de registro.
export function grupoVisual(p){
 if(p.tipo==='ingreso')return 'Ingresos';
 if(p.grupo==='Fijos'||(p.grupo==='Variables'&&['Supermercado','Gasolina'].includes(p.partida??p.nombre)))return 'Gastos fijos';
 if(p.grupo==='Disfrute')return 'Disfrute';
 if(p.grupo==='Deuda')return 'Deuda';
 if(p.grupo==='Extraordinarios'||p.grupo==='Variables')return 'Gastos extraordinarios';
 return p.grupo;
}
// El nombre de la tarjeta se puede editar, pero su clave de agrupación no cambia.
export function etiquetaGrupoVisual(grupo,partidas){
 // Las tres tarjetas agregadas no son un grupo maestro único.
 if(['Ingresos','Gastos fijos','Gastos extraordinarios'].includes(grupo))return grupo;
 const partida=partidas.find(p=>p.grupo===grupo&&grupoVisual(p)===grupo);
 return partida?.nombre_grupo||grupo;
}
export const ordenGrupo=g=>({'Ingresos':0,'Deuda':1,'Gastos fijos':2,'Disfrute':3,'Gastos extraordinarios':5})[g]??4;

const normalizar=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const esRegistroRapido=p=>p.tipo==='gasto'&&(p.grupo==='Disfrute'||p.grupo==='Variables'||['supermercado','gasolina','vaper','otros gastos','otros gastos de pagos'].includes(normalizar(p.partida??p.nombre)));
export const ordenGrupoRapido=g=>({'Disfrute':0,'Gastos fijos':1,'Gastos extraordinarios':2})[g]??3;
// Las categorías de destino son opcionales. Un nombre común permite buscar el
// mismo subgrupo en varias tarjetas sin modificar la naturaleza contable.
function grupoIngreso(p){
 if(p.tipo!=='ingreso'||p.es_traspaso)return '';
 if(p.grupo==='Ingresos para ahorro')return p.nombre_grupo&&p.nombre_grupo!==p.grupo?p.nombre_grupo:'Ingresos destinados al ahorro';
 if(p.grupo==='Ingresos')return p.nombre_grupo&&p.nombre_grupo!==p.grupo?p.nombre_grupo:'Ingresos habituales';
 return p.nombre_grupo||p.grupo||'';
}
export const nombreSubgrupo=p=>p.subtipo||grupoIngreso(p)||'';
export const claveSubgrupo=p=>nombreSubgrupo(p)?'sub:'+normalizar(nombreSubgrupo(p)):'sin-subgrupo';
// Un ingreso conserva también su conjunto de origen, aunque tenga un subgrupo.
export const nombreSeccionSubgrupo=p=>grupoIngreso(p)&&p.subtipo?grupoIngreso(p)+' · '+p.subtipo:nombreSubgrupo(p);
export const claveSeccionSubgrupo=p=>grupoIngreso(p)&&p.subtipo?'ingreso:'+JSON.stringify([p.grupo,claveSubgrupo(p)]):claveSubgrupo(p);
// Usamos todo el catálogo, incluso las partidas de otros meses, para que
// una carpeta tenga siempre la misma posición aunque se apliquen filtros.
export function maestrasClasificadas(datos){
 const grupos=mapaGrupos(datos),subtipos=new Map((datos.subtipos_partidas||[]).map(s=>[s.id,s.nombre]));
 return (datos.partidas||[]).map(p=>({...p,nombre_grupo:grupos.get(claveGrupo(p.tipo,p.grupo))||p.grupo,subtipo:subtipos.get(p.id_subtipo)||''}));
}
export const claveOrdenCarpeta=p=>JSON.stringify([grupoVisual(p),claveSeccionSubgrupo(p)]);
export function rangosCarpetas(maestras){
 const rangos=new Map();
 for(const p of maestras){const k=claveOrdenCarpeta(p),o=Number(p.orden);if(Number.isFinite(o))rangos.set(k,Math.min(rangos.get(k)??Infinity,o));}
 return rangos;
}
export function ordenarSecciones(filas){
 const mapa=new Map();
 for(const p of filas){
  const k=claveSeccionSubgrupo(p),o=Number(p.ordenCarpeta??p.orden);
  if(!mapa.has(k))mapa.set(k,{titulo:nombreSeccionSubgrupo(p)||'Sin subgrupo',filas:[],orden:Number.isFinite(o)?o:Infinity});
  const seccion=mapa.get(k);seccion.filas.push(p);if(Number.isFinite(o))seccion.orden=Math.min(seccion.orden,o);
 }
 return [...mapa].sort((a,b)=>a[1].orden-b[1].orden);
}
const claveGrupoIngreso=p=>grupoIngreso(p)?'sub:'+normalizar(grupoIngreso(p)):'';
export function coincidePartida(p,busqueda='',categoria='todos',subgrupo='todos'){
 const grupo=grupoVisual(p);
 const tipo=p.tipo==='ingreso'?'ingresos':p.tipo==='gasto'?'gastos':'ahorro';
 if(categoria!=='todos'&&categoria!==tipo&&categoria!==grupo)return false;
 if(subgrupo!=='todos'&&subgrupo!==claveSubgrupo(p)&&subgrupo!==claveGrupoIngreso(p))return false;
 const texto=normalizar([p.partida??p.nombre,grupo,p.grupo,p.nombre_grupo,p.subtipo,nombreSubgrupo(p),grupoIngreso(p),tipo].join(' '));
 return normalizar(busqueda).split(/\s+/).every(t=>texto.includes(t));
}
export const partidaVisible=p=>p.vigente!==false&&p.activa_maestro&&p.activa_ejercicio||Boolean(p.cantidad)||p.previsto>0;
export function filasPresupuesto(r,filtro,busqueda='',categoria='todos',subgrupo='todos'){
 return r.partidas.filter(p=>partidaVisible(p) &&
  (filtro==='pendientes'?p.previsto>0&&p.restante>0&&!r.cerrado:['rapido','disfrute'].includes(filtro)?esRegistroRapido(p):true) &&
  coincidePartida(p,busqueda,categoria,subgrupo));
}
const partidaAhorro={partida:'Aportación al ahorro',grupo:'Ahorro del mes',tipo:'ahorro',es_traspaso:true};
const partidaTraspaso={partida:'Traspaso entre cuentas',grupo:'Ingresos',tipo:'ingreso',es_traspaso:true};
export const mostrarAhorro=(r,filtro,busqueda='',categoria='todos',subgrupo='todos')=>
 (filtro==='todo'||filtro==='pendientes'&&!r.cerrado&&(r.objetivoAhorroMes??r.objetivo??0)>(r.aportado||0))&&
 coincidePartida(partidaAhorro,busqueda,categoria,subgrupo);
export const mostrarTraspaso=(filtro,busqueda='',categoria='todos',r={},subgrupo='todos')=>(filtro==='todo'||filtro==='pendientes'&&!r.cerrado&&r.traspasoEntradaPendiente>0)&&coincidePartida(partidaTraspaso,busqueda,categoria,subgrupo);
export function opcionesSubgrupos(r,categoria='todos'){
 // Los filtros permanecen disponibles si una partida se acaba de pagar.
 const partidas=filasPresupuesto(r,'todo','',categoria);
 if(coincidePartida(partidaTraspaso,'',categoria))partidas.push(partidaTraspaso);
 if(coincidePartida(partidaAhorro,'',categoria))partidas.push(partidaAhorro);
 const opciones=new Map();
 for(const p of partidas){const clave=claveSubgrupo(p);if(!opciones.has(clave))opciones.set(clave,nombreSubgrupo(p)||'Sin subgrupo');const ingreso=claveGrupoIngreso(p);if(ingreso&&!opciones.has(ingreso))opciones.set(ingreso,grupoIngreso(p));}
 return [['todos','Todos los subgrupos'],...[...opciones].sort((a,b)=>a[0]==='sin-subgrupo'?1:b[0]==='sin-subgrupo'?-1:a[1].localeCompare(b[1],'es'))];
}
export function moverPartida(ids,id,direccion){
 const i=ids.indexOf(id),j=i+direccion;
 if(i<0||![-1,1].includes(direccion)||j<0||j>=ids.length)return ids.slice();
 const nuevo=ids.slice();[nuevo[i],nuevo[j]]=[nuevo[j],nuevo[i]];return nuevo;
}
// Permuta solo las posiciones elegidas, también si se está usando un filtro.
// Los valores de orden se guardan en la tabla maestra, no en cada mes.
export function cambiosOrden(partidas,original,nuevo){
 const seleccion=new Set(original);
 if(seleccion.size!==original.length||nuevo.length!==original.length||new Set(nuevo).size!==nuevo.length||nuevo.some(id=>!seleccion.has(id)))throw new Error('El nuevo orden no es válido.');
 if(original.every((id,i)=>id===nuevo[i]))return [];
 const maestras=partidas.slice().sort((a,b)=>Number(a.orden)-Number(b.orden)||String(a.id).localeCompare(String(b.id)));
 if(original.some(id=>!maestras.some(p=>p.id===id)))throw new Error('Una partida ya no está disponible.');
 let i=0;
 const destino=maestras.map(p=>seleccion.has(p.id)?nuevo[i++]:p.id);
 const mapa=new Map(maestras.map(p=>[p.id,Number(p.orden)]));
 let anterior=-Infinity;
 return destino.map((id,j)=>{
  // Si el maestro tiene órdenes repetidos, usa posiciones estrictamente crecientes.
  const orden=Math.max(Number(maestras[j].orden),anterior+1);anterior=orden;
  return {id,orden,anterior:mapa.get(id)};
 }).filter(c=>c.orden!==c.anterior);
}
// Reordenar carpetas conserva el orden interno de todas sus partidas.
export function cambiosOrdenCarpetas(maestras,original,nuevo){
 const ordenadas=maestras.slice().sort((a,b)=>Number(a.orden)-Number(b.orden)||String(a.id).localeCompare(String(b.id)));
 const secciones=new Map(ordenarSecciones(ordenadas)),conjunto=new Set(original);
 if(conjunto.size!==original.length||nuevo.length!==original.length||new Set(nuevo).size!==nuevo.length||nuevo.some(k=>!conjunto.has(k))||original.some(k=>!secciones.has(k)))throw new Error('El nuevo orden de carpetas no es válido.');
 if(original.every((k,i)=>k===nuevo[i]))return [];
 let i=0;
 const destino=[...secciones.keys()].map(k=>conjunto.has(k)?nuevo[i++]:k);
 // Incluimos partidas ocultas y de otros meses para evitar que las carpetas
 // vuelvan a cambiar de posición al cambiar los filtros.
 const ids=ordenadas.map(p=>p.id),nuevos=destino.flatMap(k=>secciones.get(k).filas.map(p=>p.id));
 return cambiosOrden(ordenadas,ids,nuevos);
}
export async function guardarOrden(cambios,escribir){
 const resultados=await Promise.allSettled(cambios.map(c=>escribir(c.id,c.orden)));
 if(resultados.every(r=>r.status==='fulfilled'))return;
 // Si falla una actualización, restaura las que sí se guardaron.
 const restaurar=await Promise.allSettled(cambios.filter((c,i)=>resultados[i].status==='fulfilled').map(c=>escribir(c.id,c.anterior)));
 if(restaurar.some(r=>r.status==='rejected'))throw new Error('No se pudo guardar todo el orden. Pulsa Guardar para reintentar.');
 throw new Error('No se pudo guardar el orden. Pulsa Guardar para reintentar.');
}
