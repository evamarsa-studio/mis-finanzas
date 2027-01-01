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
export function coincidePartida(p,busqueda='',categoria='todos'){
 const grupo=grupoVisual(p);
 const tipo=p.tipo==='ingreso'?'ingresos':p.tipo==='gasto'?'gastos':'ahorro';
 if(categoria!=='todos'&&categoria!==tipo&&categoria!==grupo)return false;
 const texto=normalizar([p.partida??p.nombre,grupo,p.grupo,p.nombre_grupo,p.subtipo,tipo].join(' '));
 return normalizar(busqueda).split(/\s+/).every(t=>texto.includes(t));
}
export function filasPresupuesto(r,filtro,busqueda='',categoria='todos'){
 return r.partidas.filter(p=>(p.activa_maestro&&p.activa_ejercicio||p.cantidad||p.previsto>0) &&
  (filtro==='pendientes'?p.previsto>0&&p.restante>0&&!r.cerrado:['rapido','disfrute'].includes(filtro)?esRegistroRapido(p):true) &&
  coincidePartida(p,busqueda,categoria));
}
export const mostrarAhorro=(r,filtro,busqueda='',categoria='todos')=>
 (filtro==='todo'||filtro==='pendientes'&&!r.cerrado&&(r.objetivoAhorroMes??r.objetivo??0)>(r.aportado||0))&&
 coincidePartida({partida:'Aportación al ahorro',grupo:'Ahorro del mes',tipo:'ahorro'},busqueda,categoria);
export const mostrarTraspaso=(filtro,busqueda='',categoria='todos',r={})=>(filtro==='todo'||filtro==='pendientes'&&!r.cerrado&&r.traspasoEntradaPendiente>0)&&coincidePartida({partida:'Traspaso entre cuentas',grupo:'Ingresos',tipo:'ingreso'},busqueda,categoria);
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
export async function guardarOrden(cambios,escribir){
 const resultados=await Promise.allSettled(cambios.map(c=>escribir(c.id,c.orden)));
 if(resultados.every(r=>r.status==='fulfilled'))return;
 // Si falla una actualización, restaura las que sí se guardaron.
 const restaurar=await Promise.allSettled(cambios.filter((c,i)=>resultados[i].status==='fulfilled').map(c=>escribir(c.id,c.anterior)));
 if(restaurar.some(r=>r.status==='rejected'))throw new Error('No se pudo guardar todo el orden. Pulsa Guardar para reintentar.');
 throw new Error('No se pudo guardar el orden. Pulsa Guardar para reintentar.');
}
