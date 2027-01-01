import {cent,monthOf,shiftMonth,today} from './formato.js';
// Sugerencia para un nuevo tique: no repetir el presupuesto ya consumido.
export const importeSugerido=fila=>fila&&fila.grupo!=='Extraordinarios'&&Number(fila.pendiente_previsto)>0?Number(fila.pendiente_previsto):'';
/** Las vistas de Supabase son la fuente del real; todos los cálculos de interfaz usan céntimos. */
export function resumenMes(datos,mes,ahora=today()){
 const fila=datos.vista_resumen_mensual.find(r=>r.mes===mes);
 const futuro=mes>monthOf(ahora);
 const saldosActuales=new Map((datos.vista_saldos_cuentas||[]).map(c=>[c.id,cent(c.saldo_actual)]));
 // El ahorro de los meses futuros muestra exclusivamente el saldo real a día de hoy.
 const cuentas=datos.vista_saldos_mensuales.filter(c=>c.mes===mes).map(c=>({...c,saldo:futuro&&c.tipo==='ahorro'&&saldosActuales.has(c.id_cuenta)?saldosActuales.get(c.id_cuenta):cent(c.saldo_registrado)}));
 const partidas=datos.vista_control_mensual.filter(r=>r.mes===mes).map(r=>({...r,previsto:cent(r.importe_previsto),real:cent(r.importe_real),restante:cent(r.pendiente_previsto),desviacionCent:cent(r.desviacion),cantidad:Number(r.numero_movimientos)})).sort((a,b)=>a.orden-b.orden);
 const movimientos=datos.movimientos.filter(m=>monthOf(m.fecha)===mes);
 const tipos=new Map(datos.cuentas.map(c=>[c.id,c.tipo]));
 const sum=(pred)=>movimientos.filter(pred).reduce((s,m)=>s+cent(m.importe),0);
 const haciaAhorro=sum(m=>m.tipo==='traspaso'&&tipos.get(m.id_cuenta_destino)==='ahorro'&&tipos.get(m.id_cuenta)!=='ahorro');
 const desdeAhorro=sum(m=>m.tipo==='traspaso'&&tipos.get(m.id_cuenta)==='ahorro'&&tipos.get(m.id_cuenta_destino)!=='ahorro');
 const aportado=haciaAhorro+sum(m=>m.tipo==='ingreso'&&tipos.get(m.id_cuenta)==='ahorro');
 const retirado=desdeAhorro+sum(m=>m.tipo==='gasto'&&tipos.get(m.id_cuenta)==='ahorro');
 const ingresosReales=cent(fila?.ingresos_reales),gastosReales=cent(fila?.gastos_reales);
 const ejercicio=datos.ejercicios.find(e=>e.anio===Number(mes.slice(0,4)));
 const saldoPagos=cent(fila?.saldo_pagos), gastosPendientes=cent(fila?.gastos_pendientes),ingresosPendientes=cent(fila?.ingresos_pendientes);
 // Los ingresos destinados a ahorro se identifican por su grupo editable.
 const idsAhorro=new Set(partidas.filter(p=>p.tipo==='ingreso'&&p.grupo==='Ingresos para ahorro').map(p=>p.id_partida));
 const extrasPendientes=partidas.filter(p=>idsAhorro.has(p.id_partida)).reduce((s,p)=>s+p.restante,0);
 const extrasDirectos=sum(m=>m.tipo==='ingreso'&&idsAhorro.has(m.id_partida)&&tipos.get(m.id_cuenta)==='ahorro');
 // Aplica las transferencias posteriores a cada cobro reservado, en orden real.
 // Un traspaso ordinario anterior a la paga extra no consume su reserva.
 const ordenados=movimientos.slice().sort((a,b)=>a.fecha.localeCompare(b.fecha)||String(a.fecha_creacion||'').localeCompare(String(b.fecha_creacion||''))||(a.tipo==='ingreso'?-1:0)-(b.tipo==='ingreso'?-1:0));
 let extraSinTraspasar=0;
 for(const m of ordenados){
  if(m.tipo==='ingreso'&&idsAhorro.has(m.id_partida)&&tipos.get(m.id_cuenta)!=='ahorro')extraSinTraspasar+=cent(m.importe);
  if(m.tipo==='traspaso'&&tipos.get(m.id_cuenta_destino)==='ahorro'&&tipos.get(m.id_cuenta)!=='ahorro')extraSinTraspasar=Math.max(0,extraSinTraspasar-cent(m.importe));
 }
 const reservaCobrada=fila?.cerrado?0:extraSinTraspasar;
 const reservaAhorro=fila?.cerrado?0:extrasPendientes+reservaCobrada;
 const entradasRegistradas=ingresosReales+desdeAhorro,salidasRegistradas=gastosReales+haciaAhorro+extrasDirectos;
 const anterior=datos.vista_resumen_mensual.find(x=>x.mes===shiftMonth(mes,-1));
 // Un mes futuro empieza con sus propios ingresos previstos. Solo se añade
 // el saldo de pagos que quedó realmente al cerrar el mes anterior.
 const saldoInicioPrevisto=futuro?(anterior?.cerrado?cent(anterior.saldo_pagos):0):saldoPagos;
 const pagosPrevistos=saldoInicioPrevisto+ingresosPendientes-reservaAhorro;
 const dineroLibre=pagosPrevistos-gastosPendientes;
 const disponibleRegistrado=saldoPagos-gastosPendientes-reservaCobrada;
 return {mes,ejercicio,cuentas,partidas,movimientos,cerrado:!!fila?.cerrado,
  objetivo:cent(fila?.objetivo_traspaso_mensual),saldoPagos,saldoAhorro:cent(fila?.saldo_ahorro),
  ingresosPrevistos:cent(fila?.ingresos_previstos),gastosPrevistos:cent(fila?.gastos_previstos),
  ingresosReales,gastosReales,entradasRegistradas,salidasRegistradas,desdeAhorro,haciaAhorro,
  entradasTotales:entradasRegistradas+ingresosPendientes,salidasTotales:salidasRegistradas+gastosPendientes+reservaAhorro,
  gastosPendientes,ingresosPendientes,
  dineroLibre,disponibleRegistrado,pagosPrevistos,reservaAhorro,extrasDirectos,futuro,ahorroNeto:cent(fila?.ahorro_neto_real),aportado,retirado};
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
  else if(mes<=monthOf(ahora))proyeccion=r.saldoAhorro+r.saldoPagos+r.ingresosPendientes-r.gastosPendientes;
  else proyeccion+=bruto;
  // El plan es independiente de los movimientos reales; los meses abiertos muestran la desviación provisional.
  const ahorroReal=r.cerrado||mes<=monthOf(ahora)?r.ahorroNeto:null;
  resultados.push({...r,ahorroPrevisto,saldoPrevisto,saldoReal:mes<=monthOf(ahora)||r.cerrado?r.saldoAhorro:null,desviacion:ahorroReal===null?null:ahorroReal-ahorroPrevisto,proyeccion,realCerrado:r.cerrado?r.ahorroNeto:null,ahorroReal});
 }
 return resultados;
}
