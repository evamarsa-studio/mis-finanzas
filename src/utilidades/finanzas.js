import {cent,monthOf,shiftMonth,today} from './formato.js';
import {maestrasClasificadas,rangosCarpetas,claveOrdenCarpeta} from '../modulos/presupuesto/orden.js';
import {mapaGrupos,claveGrupo,vigentePartidaMes} from './clasificacion.js';
// Sugerencia para un nuevo tique: no repetir el presupuesto ya consumido.
export const importeSugerido=fila=>fila&&Number(fila.pendiente_previsto)>0?Number(fila.pendiente_previsto):'';
/** Las vistas de Supabase son la fuente del real; todos los cálculos de interfaz usan céntimos. */
export function resumenMes(datos,mes,ahora=today()){
 const fila=datos.vista_resumen_mensual.find(r=>r.mes===mes);
 const futuro=mes>monthOf(ahora);
 const saldosActuales=new Map((datos.vista_saldos_cuentas||[]).map(c=>[c.id,cent(c.saldo_actual)]));
 // El ahorro de los meses futuros muestra exclusivamente el saldo real a día de hoy.
 const cuentas=datos.vista_saldos_mensuales.filter(c=>c.mes===mes).map(c=>({...c,saldo:futuro&&c.tipo==='ahorro'&&saldosActuales.has(c.id_cuenta)?saldosActuales.get(c.id_cuenta):cent(c.saldo_registrado)}));
 const nombresGrupos=mapaGrupos(datos);
 const subtipos=new Map((datos.subtipos_partidas||[]).map(s=>[s.id,s.nombre])),maestro=new Map((datos.partidas||[]).map(p=>[p.id,p]));
 const partidas=datos.vista_control_mensual.filter(r=>r.mes===mes).map(r=>({...r,nombre_grupo:nombresGrupos.get(claveGrupo(r.tipo,r.grupo))||r.grupo,subtipo:subtipos.get(maestro.get(r.id_partida)?.id_subtipo)||'',previsto:cent(r.importe_previsto),real:cent(r.importe_real),restante:cent(r.pendiente_previsto),desviacionCent:cent(r.desviacion),cantidad:Number(r.numero_movimientos)})).sort((a,b)=>a.orden-b.orden);
 const rangos=rangosCarpetas(maestrasClasificadas(datos));
 for(const p of partidas){p.ordenCarpeta=rangos.get(claveOrdenCarpeta(p))??p.orden;const ficha=maestro.get(p.id_partida);p.vigente=ficha?vigentePartidaMes(datos,ficha,mes):true;}
 const movimientos=datos.movimientos.filter(m=>monthOf(m.fecha)===mes);
 const tipos=new Map(datos.cuentas.map(c=>[c.id,c.tipo]));
 const traspasos=movimientos.filter(m=>m.tipo==='traspaso');
 const traspasosPorCuenta=datos.cuentas.filter(c=>c.activa!==false||traspasos.some(m=>m.id_cuenta===c.id||m.id_cuenta_destino===c.id)).map(c=>{
  const entradas=traspasos.filter(m=>m.id_cuenta_destino===c.id).reduce((s,m)=>s+cent(m.importe),0);
  const salidas=traspasos.filter(m=>m.id_cuenta===c.id).reduce((s,m)=>s+cent(m.importe),0);
  return {...c,entradas,salidas,neto:entradas-salidas};
 });
 const sum=(pred)=>movimientos.filter(pred).reduce((s,m)=>s+cent(m.importe),0);
 const traspasosAhorro=traspasos.filter(m=>tipos.get(m.id_cuenta_destino)==='ahorro'&&tipos.get(m.id_cuenta)!=='ahorro');
 const haciaAhorro=traspasosAhorro.reduce((s,m)=>s+cent(m.importe),0);
 const desdeAhorro=sum(m=>m.tipo==='traspaso'&&tipos.get(m.id_cuenta)==='ahorro'&&tipos.get(m.id_cuenta_destino)!=='ahorro');
 // Entradas y salidas de pagos procedentes de otras cuentas: los traspasos internos
 // entre dos cuentas de pagos no cambian el total disponible y se excluyen.
 const traspasosEntrada=movimientos.filter(m=>m.tipo==='traspaso'&&tipos.get(m.id_cuenta_destino)==='pagos'&&tipos.get(m.id_cuenta)!=='pagos');
 const traspasosSalida=movimientos.filter(m=>m.tipo==='traspaso'&&tipos.get(m.id_cuenta)==='pagos'&&tipos.get(m.id_cuenta_destino)!=='pagos');
 const traspasosEntradaTotal=traspasosEntrada.reduce((s,m)=>s+cent(m.importe),0);
 const traspasosSalidaTotal=traspasosSalida.reduce((s,m)=>s+cent(m.importe),0);
 const salidasAhorroPagos=traspasosSalida.filter(m=>tipos.get(m.id_cuenta_destino)==='ahorro').reduce((s,m)=>s+cent(m.importe),0);
 const saldoInicioPagos=datos.vista_saldos_mensuales.filter(c=>c.mes===mes&&c.tipo==='pagos').reduce((s,c)=>s+cent(c.saldo_inicio),0);
 const aportado=haciaAhorro+sum(m=>m.tipo==='ingreso'&&tipos.get(m.id_cuenta)==='ahorro');
 const retirado=desdeAhorro+sum(m=>m.tipo==='gasto'&&tipos.get(m.id_cuenta)==='ahorro');
 const ingresosReales=cent(fila?.ingresos_reales),gastosReales=cent(fila?.gastos_reales);
 const ejercicio=datos.ejercicios.find(e=>e.anio===Number(mes.slice(0,4)));
 const saldoPagos=cent(fila?.saldo_pagos), gastosPendientes=cent(fila?.gastos_pendientes),ingresosPendientesExternos=cent(fila?.ingresos_pendientes);
 // Una paga o bonus se mantiene en pagos hasta que exista una salida registrada.
 // Si se cobra directamente en ahorro, se refleja como una aportación real.
 const partidasAhorro=partidas.filter(p=>p.tipo==='ingreso'&&p.grupo==='Ingresos para ahorro');
 const idsAhorro=new Set(partidasAhorro.map(p=>p.id_partida));
 const objetivo=cent(fila?.objetivo_traspaso_mensual);
 const extrasAhorroPrevistos=partidasAhorro.reduce((s,p)=>s+p.previsto,0);
 const ajustes=(datos.presupuesto_traspasos_mensual||[]).filter(p=>p.mes===mes);
 const ajusteAhorro=ajustes.find(p=>p.tipo==='ahorro'),ajusteEntrada=ajustes.find(p=>p.tipo==='entrada');
 const objetivoAhorroBase=objetivo+extrasAhorroPrevistos;
 const objetivoAhorroMes=ajusteAhorro?cent(ajusteAhorro.importe_previsto):objetivoAhorroBase;
 const traspasoEntradaPrevisto=cent(ajusteEntrada?.importe_previsto);
 const traspasoEntradaPendiente=fila?.cerrado?0:Math.max(0,traspasoEntradaPrevisto-traspasosEntradaTotal);
 const ingresosPendientes=ingresosPendientesExternos+traspasoEntradaPendiente;
 const extrasDirectos=sum(m=>m.tipo==='ingreso'&&idsAhorro.has(m.id_partida)&&tipos.get(m.id_cuenta)==='ahorro');
 const entradasRegistradas=ingresosReales+traspasosEntradaTotal,salidasRegistradas=gastosReales+traspasosSalidaTotal+extrasDirectos;
 const anterior=datos.vista_resumen_mensual.find(x=>x.mes===shiftMonth(mes,-1));
 // Un mes futuro empieza con sus propios ingresos previstos. Solo se añade
 // el saldo de pagos que quedó realmente al cerrar el mes anterior.
 const saldoInicioPrevisto=futuro?(anterior?.cerrado?cent(anterior.saldo_pagos):0):saldoPagos;
 const ingresosPrevistos=cent(fila?.ingresos_previstos);
 const ingresosPresupuesto=ingresosPrevistos+traspasoEntradaPrevisto;
 const pagosPrevistos=saldoInicioPrevisto+(futuro?ingresosPresupuesto:ingresosPendientes);
 const dineroLibre=pagosPrevistos-gastosPendientes;
 const disponibleRegistrado=saldoPagos-gastosPendientes;
 return {mes,ejercicio,cuentas,partidas,movimientos,cerrado:!!fila?.cerrado,
  objetivo,objetivoAhorroBase,objetivoAhorroMes,ahorroAjustado:!!ajusteAhorro,entradaAjustada:!!ajusteEntrada,traspasoEntradaPrevisto,traspasoEntradaPendiente,extrasAhorroPrevistos,saldoPagos,saldoAhorro:cent(fila?.saldo_ahorro),
  ingresosPrevistos,ingresosPresupuesto,gastosPrevistos:cent(fila?.gastos_previstos),
  ingresosReales,gastosReales,entradasRegistradas,salidasRegistradas,desdeAhorro,haciaAhorro,traspasosEntrada,traspasosSalida,traspasosEntradaTotal,traspasosSalidaTotal,traspasosAhorro,salidasAhorroPagos,traspasos,traspasosPorCuenta,traspasosNetoPagos:traspasosEntradaTotal-traspasosSalidaTotal,saldoInicioPagos,
  entradasTotales:entradasRegistradas+ingresosPendientes,salidasTotales:salidasRegistradas+gastosPendientes,
  gastosPendientes,ingresosPendientes,ingresosPendientesExternos,
  dineroLibre,disponibleRegistrado,pagosPrevistos,extrasDirectos,futuro,ahorroNeto:cent(fila?.ahorro_neto_real),aportado,retirado};
}
export function anual(datos,anio,ahora=today()){
 const mesInicial=anio+'-01-01',base=datos.vista_saldos_mensuales.filter(c=>c.mes===mesInicial);
 let saldoPrevisto=base.filter(c=>c.tipo==='ahorro').reduce((s,c)=>s+cent(c.saldo_inicio),0);
 let efectivoInicial=base.filter(c=>c.tipo==='pagos').reduce((s,c)=>s+cent(c.saldo_inicio),0),proyeccion=saldoPrevisto;
 const ejercicio=datos.ejercicios.find(e=>e.anio===Number(anio)),inicio=monthOf(ejercicio?.fecha_inicio||mesInicial);
 const resultados=[];
 for(let mes=mesInicial;mes.slice(0,4)===String(anio);mes=shiftMonth(mes,1)){
  const r=resumenMes(datos,mes,ahora);
  if(mes<inicio){resultados.push({...r,ahorroPrevisto:null,saldoPrevisto:null,saldoReal:null,desviacion:null,proyeccion:null,realCerrado:null,ahorroReal:null});continue;}
  const bruto=r.ingresosPrevistos-r.gastosPrevistos,ahorroPrevisto=bruto+efectivoInicial;
  saldoPrevisto+=ahorroPrevisto;efectivoInicial=0;
  if(r.cerrado)proyeccion=r.saldoAhorro;
  else if(mes<=monthOf(ahora))proyeccion=r.saldoAhorro+r.saldoPagos+r.ingresosPendientesExternos-r.gastosPendientes;
  else proyeccion+=bruto;
  // El plan es independiente de los movimientos reales; los meses abiertos muestran la desviación provisional.
  const ahorroReal=r.cerrado||mes<=monthOf(ahora)?r.ahorroNeto:null;
  resultados.push({...r,ahorroPrevisto,saldoPrevisto,saldoReal:mes<=monthOf(ahora)||r.cerrado?r.saldoAhorro:null,desviacion:ahorroReal===null?null:ahorroReal-ahorroPrevisto,proyeccion,realCerrado:r.cerrado?r.ahorroNeto:null,ahorroReal});
 }
 return resultados;
}
