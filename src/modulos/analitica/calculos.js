import {cent,monthOf,today,shortMonth} from '../../utilidades/formato.js';
import {resumenMes} from '../../utilidades/finanzas.js';
import {grupoVisual,etiquetaGrupoVisual,claveSubgrupo,nombreSubgrupo} from '../presupuesto/orden.js';

export const mesesEjercicio=anio=>Array.from({length:12},(_,i)=>anio+'-'+String(i+1).padStart(2,'0')+'-01');
export const sumar=(filas,campo)=>filas.reduce((s,f)=>s+(f[campo]??0),0);
export function resumenEjercicio(datos,anio,ahora=today()){
 const e=datos.ejercicios.find(e=>e.anio===Number(anio));
 if(!e)return [];
 const inicio=monthOf(e.fecha_inicio||anio+'-01-01');
 return mesesEjercicio(anio).filter(m=>m>=inicio).map(m=>{
  const r=resumenMes(datos,m,ahora);
  return {...r,observable:r.cerrado||m<=monthOf(ahora)};
 });
}
export function seleccionarPeriodo(meses,periodo,mes){
 return periodo==='mes'?meses.filter(r=>Number(r.mes.slice(5,7))===Number(mes)):meses;
}
export function comparar(meses,tipo){
 const gasto=tipo==='gasto',p=gasto?'gastosPrevistos':'ingresosPrevistos',r=gasto?'gastosReales':'ingresosReales',pend=gasto?'gastosPendientes':'ingresosPendientesExternos';
 const signo=gasto?1:-1;
 const observados=meses.filter(m=>m.observable),cerrados=observados.filter(m=>m.cerrado);
 const previsto=sumar(meses,p),real=observados.length?sumar(observados,r):null;
 const comparable=sumar(cerrados,p),realCerrado=sumar(cerrados,r);
 // La desviación definitiva solo existe para meses cerrados. No confundir
 // gasto aún pendiente con dinero no consumido al cierre.
 const estimado=meses.reduce((s,m)=>s+(m.observable?m[r]+(m.cerrado?0:m[pend]):m[p]),0);
 return {previsto,real,comparable,realCerrado,desviacion:cerrados.length?(signo*(comparable-realCerrado)||0):null,estimado,desviacionEstimada:(signo*(previsto-estimado)||0),observados:observados.length,cerrados:cerrados.length,
  provisional:observados.some(m=>!m.cerrado),filas:meses.map(m=>({mes:m.mes,previsto:m[p],real:m.observable?m[r]:null,desviacion:m.observable&&m.cerrado?(signo*(m[p]-m[r])||0):null,estimado:m.observable?m[r]+(m.cerrado?0:m[pend]):m[p],cerrado:m.cerrado}))};
}
export function filasGastos(meses){
 return meses.flatMap(m=>m.partidas.filter(p=>p.tipo==='gasto'&&(p.previsto||p.real||p.cantidad||p.vigente!==false&&p.activa_maestro&&p.activa_ejercicio)).map(p=>({
  id:p.id_partida,nombre:p.partida,grupo:grupoVisual(p),grupoNombre:etiquetaGrupoVisual(grupoVisual(p),m.partidas),subgrupo:claveSubgrupo(p),subgrupoNombre:nombreSubgrupo(p)||'Sin subgrupo',
  previsto:p.previsto,real:m.observable?p.real:0,cantidad:m.observable?p.cantidad||0:0,comparable:m.observable?p.previsto:0,observable:m.observable,
  estimado:m.observable?p.real+(m.cerrado?0:p.restante):p.previsto
 })));
}
function opciones(filas,clave,nombre){
 return [...new Map(filas.map(f=>[f[clave],f[nombre]])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'es'));
}
export function estadisticasGastos(meses,filtros={},universo=meses){
 const filas=filasGastos(meses),catalogo=filasGastos(universo);
 const grupos=opciones(catalogo,'grupo','grupoNombre');
 const grupo=grupos.some(([id])=>id===filtros.grupo)?filtros.grupo:'todos';
 const delGrupo=catalogo.filter(f=>grupo==='todos'||f.grupo===grupo);
 const subgrupos=opciones(delGrupo,'subgrupo','subgrupoNombre');
 const subgrupo=subgrupos.some(([id])=>id===filtros.subgrupo)?filtros.subgrupo:'todos';
 const delSubgrupo=delGrupo.filter(f=>subgrupo==='todos'||f.subgrupo===subgrupo);
 const partidas=opciones(delSubgrupo,'id','nombre');
 const partida=partidas.some(([id])=>id===filtros.partida)?filtros.partida:'todos';
 const filtradas=filas.filter(f=>(grupo==='todos'||f.grupo===grupo)&&(subgrupo==='todos'||f.subgrupo===subgrupo)&&(partida==='todos'||f.id===partida));
 const observados=meses.filter(m=>m.observable).length;
 const total=sumar(filas,'real'),real=sumar(filtradas,'real'),previsto=sumar(filtradas,'previsto'),comparable=sumar(filtradas,'comparable'),cantidad=sumar(filtradas,'cantidad');
 // Una categoría transversal (Vehículo, Vivienda...) suma sus partidas incluso
 // cuando están repartidas entre gastos fijos y extraordinarios.
 const nivel=['grupos','subgrupos','partidas'].includes(filtros.nivel)?filtros.nivel:subgrupo!=='todos'||partida!=='todos'?'partidas':'subgrupos';
 const mapa=new Map();
 for(const f of filtradas){
  const [id,nombre]=nivel==='grupos'?['grupo:'+f.grupo,f.grupoNombre]:nivel==='partidas'?['partida:'+f.id,f.nombre]:f.subgrupo==='sin-subgrupo'?['grupo:'+f.grupo,f.grupoNombre]:[f.subgrupo,f.subgrupoNombre];
  if(!mapa.has(id))mapa.set(id,{id,nombre,previsto:0,real:0,comparable:0,cantidad:0,estimado:0});
  const v=mapa.get(id);
  for(const k of ['previsto','real','comparable','cantidad','estimado'])v[k]+=f[k];
 }
 const categorias=[...mapa.values()].filter(f=>f.previsto||f.real||f.cantidad).sort((a,b)=>b.real-a.real||b.previsto-a.previsto||a.nombre.localeCompare(b.nombre,'es')).map(f=>({...f,desviacion:observados?f.comparable-f.real:null,porcentaje:real?f.real/real*100:0}));
 return {grupos,subgrupos,partidas,grupo,subgrupo,partida,nivel,categorias,previsto,comparable,real:observados?real:null,desviacion:observados?comparable-real:null,cantidad,total:observados?total:null,porcentaje:total?real/total*100:0,observados,provisional:meses.some(m=>m.observable&&!m.cerrado)};
}

// El ahorro previsto proviene de la partida de aportación de cada mes,
// no del sobrante teórico. La proyección es un escenario, nunca saldo real.
export function planAhorro(datos,anio,ahora=today()){
 const actualMes=monthOf(ahora),anioActual=Number(ahora.slice(0,4)),activo=Number(anio);
 const actual=sumar((datos.vista_saldos_cuentas||[]).filter(c=>c.tipo==='ahorro').map(c=>({saldo:cent(c.saldo_actual)})),'saldo');
 const saldoInicio=mes=>sumar((datos.vista_saldos_mensuales||[]).filter(c=>c.mes===mes&&c.tipo==='ahorro').map(c=>({saldo:cent(c.saldo_inicio)})),'saldo');
 // Una entrada prevista a pagos solo identifica el destino. Si todas las
 // demás cuentas son de ahorro, puede tratarse como retirada prevista.
 const fuentes=(datos.cuentas||[]).filter(c=>c.activa!==false&&c.tipo!=='pagos');
 const unicaFuente=fuentes.length>0&&fuentes.every(c=>c.tipo==='ahorro');
 const idsAhorro=new Set((datos.cuentas||[]).filter(c=>c.tipo==='ahorro').map(c=>c.id));
 const previstaRetirada=r=>unicaFuente?r.traspasoEntradaPrevisto:0;
 const movimientoPrevisto=r=>r.objetivoAhorroMes-previstaRetirada(r);
 const pendiente=r=>Math.max(0,r.objetivoAhorroMes-r.aportado)-Math.max(0,previstaRetirada(r)-r.traspasosEntrada.filter(m=>idsAhorro.has(m.id_cuenta)).reduce((s,m)=>s+cent(m.importe),0));
 const meses=resumenEjercicio(datos,anio,ahora);
 if(!meses.length)return {actual,filas:[],proyeccion:null,unicaFuente,saldoInicial:null,futuro:activo>anioActual};
 let saldoPlan=saldoInicio(meses[0].mes);
 // Los ejercicios futuros enlazan las aportaciones pendientes de ejercicios
 // existentes desde el saldo real de hoy, sin dar por cobrado ningún ingreso.
 let proyeccion=actual;
 if(activo>anioActual){
  for(const e of datos.ejercicios.filter(e=>e.anio>=anioActual&&e.anio<activo).sort((a,b)=>a.anio-b.anio)){
   for(const r of resumenEjercicio(datos,e.anio,ahora)){
    if(r.mes>=actualMes&&!r.cerrado)proyeccion+=pendiente(r);
   }
  }
  saldoPlan=proyeccion;
 }
 const saldoInicial=saldoPlan;
 const filas=meses.map(r=>{
  const previsto=movimientoPrevisto(r);
  saldoPlan+=previsto;
  const real=r.observable?r.ahorroNeto:null;
  // El saldo real de un mes histórico jamás se sustituye por el de hoy.
  if(r.mes<actualMes||r.cerrado)proyeccion=r.saldoAhorro;
  else if(r.mes===actualMes)proyeccion=actual+pendiente(r);
  else proyeccion+=pendiente(r);
  return {...r,previsto,real,desviacion:real===null?null:real-previsto,saldoPlan,saldoReal:r.observable?r.saldoAhorro:null,proyeccion};
 });
 return {actual,filas,proyeccion:filas.at(-1)?.proyeccion??null,unicaFuente,saldoInicial,pasado:activo<anioActual,futuro:activo>anioActual};
}
export function totalesAhorro(filas){
 const observados=filas.filter(r=>r.observable);
 const previsto=sumar(filas,'previsto'),real=observados.length?sumar(observados,'real'):null;
 return {previsto,comparable:sumar(observados,'previsto'),real,aportado:sumar(observados,'aportado'),retirado:sumar(observados,'retirado'),desviacion:real===null?null:real-sumar(observados,'previsto'),provisional:observados.some(r=>!r.cerrado)};
}


// Una sola trayectoria: saldo real hasta hoy y continuación estimada.
// El punto de hoy conecta las líneas, incluso antes de finalizar el mes.
export function evolucionAhorro(plan,ahora=today()){
 const mesActual=monthOf(ahora);
 const puntos=[{etiqueta:'Inicio',real:plan.futuro?null:plan.saldoInicial,proyeccion:plan.futuro?plan.saldoInicial:null}];
 for(const r of plan.filas){
  const etiqueta=shortMonth(r.mes);
  if(r.mes<mesActual||r.cerrado){
   puntos.push({etiqueta,real:r.saldoReal,proyeccion:null});
  }else if(r.mes===mesActual){
   puntos.push({etiqueta:'Hoy',real:plan.actual,proyeccion:plan.actual});
   puntos.push({etiqueta,real:null,proyeccion:r.proyeccion});
  }else{
   // Si el último mes observado está cerrado, la proyección parte de ese saldo.
   const anterior=puntos.at(-1);
   if(anterior.proyeccion===null&&anterior.real!==null)anterior.proyeccion=anterior.real;
   puntos.push({etiqueta,real:null,proyeccion:r.proyeccion});
  }
 }
 return puntos;
}

// La distribución representa exclusivamente la métrica elegida, sin mezclar
// gastos registrados y presupuestos de meses todavía futuros.
export function distribucionGastos(t,metrica='real'){
 const clave=metrica==='previsto'?'previsto':'real';
 const total=clave==='real'?t.real:t.previsto;
 const categorias=t.categorias.filter(c=>c[clave]>0).sort((a,b)=>b[clave]-a[clave]||a.nombre.localeCompare(b.nombre,'es')).map(c=>({...c,valor:c[clave],porcentajeDistribucion:total>0?c[clave]/total*100:0}));
 return {metrica:clave,total,categorias};
}
