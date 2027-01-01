import test from 'node:test';
import assert from 'node:assert/strict';
import {resumenEjercicio,comparar,estadisticasGastos,seleccionarPeriodo,planAhorro,totalesAhorro,evolucionAhorro,distribucionGastos} from '../src/modulos/analitica/calculos.js';
import {vistaAnalitica} from '../src/modulos/analitica/vista.js';
const mes='2027-01-01',feb='2027-02-01',ahora='2027-01-15';
const d={
 ejercicios:[{anio:2027,fecha_inicio:mes}],
 cuentas:[{id:'p',tipo:'pagos'},{id:'a',tipo:'ahorro'}],
 vista_saldos_cuentas:[{id:'a',tipo:'ahorro',saldo_actual:16000}],
 vista_saldos_mensuales:[{mes,tipo:'ahorro',saldo_inicio:16600,saldo_registrado:16000}],
 vista_resumen_mensual:Array.from({length:12},(_,i)=>({mes:'2027-'+String(i+1).padStart(2,'0')+'-01',ingresos_previstos:2500,gastos_previstos:1000,ingresos_reales:i===0?2500:0,gastos_reales:i===0?200:0,ingresos_pendientes:i===0?0:2500,gastos_pendientes:i===0?850:1000,objetivo_traspaso_mensual:300,saldo_ahorro:16000,ahorro_neto_real:i===0?-600:0})),
 partidas:[{id:'gas',nombre:'Gasolina',grupo:'Variables',tipo:'gasto',id_subtipo:'veh'},{id:'mec',nombre:'Taller',grupo:'Extraordinarios',tipo:'gasto',id_subtipo:'veh2'},{id:'al',nombre:'Alquiler',grupo:'Fijos',tipo:'gasto',id_subtipo:'viv'},{id:'nom',nombre:'Nómina',tipo:'ingreso',grupo:'Ingresos'}],
 subtipos_partidas:[{id:'veh',nombre:'Vehículo'},{id:'veh2',nombre:'Vehículo'},{id:'viv',nombre:'Vivienda'}],
 vista_control_mensual:[],
 movimientos:[{tipo:'ingreso',fecha:mes,id_cuenta:'p',id_partida:'nom',importe:2500},{tipo:'traspaso',fecha:mes,id_cuenta:'a',id_cuenta_destino:'p',importe:600}]
};
function fila(m,id,prev,real,n,pend){
 const p=d.partidas.find(p=>p.id===id);
 return {mes:m,id_partida:id,partida:p.nombre,tipo:p.tipo,grupo:p.grupo,activa_maestro:true,activa_ejercicio:true,importe_previsto:prev,importe_real:real,numero_movimientos:n,pendiente_previsto:pend,orden:1};
}
d.vista_control_mensual=[fila(mes,'gas',50,40,2,10),fila(mes,'mec',0,60,1,0),fila(mes,'al',100,100,1,0),fila(mes,'nom',2500,2500,1,0),fila(feb,'gas',50,0,0,50),fila(feb,'al',100,0,0,100)];
test('comparativa anual: futuro suma al presupuesto, no a la desviación real',()=>{
 const t=comparar(resumenEjercicio(d,2027,ahora),'gasto');
 assert.equal(t.previsto,1200000);assert.equal(t.real,20000);assert.equal(t.comparable,0);assert.equal(t.desviacion,null);assert.equal(t.cerrados,0);assert.equal(t.filas[0].desviacion,null);
 assert.equal(t.estimado,1205000);assert.equal(t.desviacionEstimada,-5000);
 assert.equal(t.filas[1].real,null);assert.equal(t.filas[1].desviacion,null);
 const ingresos=comparar(resumenEjercicio(d,2027,ahora),'ingreso');
 assert.equal(ingresos.real,250000);assert.equal(ingresos.desviacion,null); // sin los 600 transferidos
});
test('mes futuro: real y desviación no existen todavía',()=>{
 const t=comparar(seleccionarPeriodo(resumenEjercicio(d,2027,ahora),'mes',2),'gasto');
 assert.equal(t.previsto,100000);assert.equal(t.real,null);assert.equal(t.desviacion,null);assert.equal(t.estimado,100000);
});
test('estadísticas: vehículo agrupa gasto fijo y extraordinario, excluye ingresos y traspasos',()=>{
 const m=resumenEjercicio(d,2027,ahora),t=estadisticasGastos(m);
 assert.equal(t.real,20000);assert.equal(t.cantidad,4);assert.equal(t.categorias.find(c=>c.nombre==='Vehículo').real,10000);
 const v=estadisticasGastos(m,{subgrupo:'sub:vehiculo',nivel:'partidas'});
 assert.equal(v.real,10000);assert.equal(v.porcentaje,50);assert.equal(v.categorias.length,2);
 assert.equal(v.categorias[0].nombre,'Taller');
 const gas=estadisticasGastos(m,{subgrupo:'sub:vehiculo',partida:'gas',nivel:'partidas'});
 assert.equal(gas.real,4000);assert.equal(gas.cantidad,2);
 assert.equal(estadisticasGastos(m,{grupo:'Gastos fijos',subgrupo:'sub:vehiculo'}).real,4000);
 assert.equal(estadisticasGastos(m,{subgrupo:'sub:vehiculo',nivel:'subgrupos'}).categorias.length,1);
});
test('ahorro: objetivo mensual, retirada real, proyección sin convertir dinero libre en saldo',()=>{
 const a=planAhorro(d,2027,ahora);
 assert.equal(a.actual,1600000);assert.equal(a.filas[0].previsto,30000);assert.equal(a.filas[0].real,-60000);assert.equal(a.filas[0].desviacion,-90000);
 assert.equal(a.filas[1].real,null);assert.equal(a.proyeccion,1960000);
 assert.equal(totalesAhorro(a.filas).previsto,360000);
 assert.equal(totalesAhorro(a.filas).desviacion,-90000);
});
test('ahorro: registra extras y objetivos manuales; solo aportación pendiente en proyección',()=>{
 const x=structuredClone(d);
 x.presupuesto_traspasos_mensual=[{mes,tipo:'ahorro',importe_previsto:500},{mes:feb,tipo:'entrada',importe_previsto:100}];
 x.movimientos.push({fecha:mes,tipo:'traspaso',id_cuenta:'p',id_cuenta_destino:'a',importe:100});
 x.vista_saldos_cuentas[0].saldo_actual+=100;x.vista_resumen_mensual[0].ahorro_neto_real+=100;x.vista_resumen_mensual[0].saldo_ahorro+=100;
 x.vista_control_mensual.push({...fila(feb,'nom',2000,0,0,2000),id_partida:'extra',partida:'Extra',grupo:'Ingresos para ahorro'});
 const a=planAhorro(x,2027,ahora);
 assert.equal(a.filas[0].previsto,50000);assert.equal(a.filas[0].real,-50000);
 assert.equal(a.filas[1].previsto,220000);assert.equal(a.proyeccion,2170000);
});
test('mes cerrado no proyecta aportaciones pendientes y conserva saldo histórico',()=>{
 const x=structuredClone(d);x.vista_resumen_mensual[0].cerrado=true;
 const a=planAhorro(x,2027,ahora);
 assert.equal(a.filas[0].proyeccion,1600000);assert.equal(a.proyeccion,1930000);
});
test('la interfaz de analítica tiene selectores y módulos renderizables',()=>{
 for(const seccion of ['ahorro','comparativa','gastos']){
  const html=vistaAnalitica(d,{anio:2027,periodo:'mes',mes:1,seccion});
  assert.match(html,/id="analitica-anio"/);assert.match(html,/id="analitica-mes"/);assert.match(html,/Gastos por categoría/);
  assert.doesNotMatch(html,/NaN|undefined/);
 }
 assert.match(vistaAnalitica(d,{anio:2027,periodo:'anio',seccion:'gastos'}),/id="analitica-subgrupo"/);
});
test('el filtro de una partida sin previsión ese mes sigue disponible al cambiar de periodo',()=>{
 const universo=resumenEjercicio(d,2027,ahora),m=seleccionarPeriodo(universo,'mes',2);
 const t=estadisticasGastos(m,{partida:'mec',nivel:'partidas'},universo);
 assert.equal(t.partida,'mec');assert.equal(t.previsto,0);assert.equal(t.real,null);assert.equal(t.categorias.length,0);
});
test('un ejercicio futuro enlaza los importes pendientes del año actual sin crear saldo real',()=>{
 const x=structuredClone(d);
 x.ejercicios.push({anio:2028,fecha_inicio:'2028-01-01'});
 x.vista_resumen_mensual.push(...d.vista_resumen_mensual.map(f=>({...f,mes:f.mes.replace('2027','2028'),ahorro_neto_real:0,ingresos_reales:0,gastos_reales:0})));
 const a=planAhorro(x,2028,ahora);
 assert.equal(a.actual,1600000);assert.equal(a.filas[0].saldoPlan,1990000);assert.equal(a.filas[0].real,null);assert.equal(a.proyeccion,2320000);
 const html=vistaAnalitica(x,{anio:2028,periodo:'anio',seccion:'ahorro'});
 assert.match(html,/Proyección a diciembre 2028/);
 assert.doesNotMatch(html,/Proyección a diciembre 2027/);
});
test('desviación definitiva: solo se suma la diferencia de meses cerrados, no la parte sin gastar del mes abierto',()=>{
 const x=structuredClone(d);
 x.vista_resumen_mensual[0].cerrado=true;
 x.vista_resumen_mensual[0].gastos_pendientes=0;
 x.vista_resumen_mensual[0].ingresos_reales=2600;
 x.vista_resumen_mensual[1].gastos_reales=500;
 const m=resumenEjercicio(x,2027,'2027-02-15'),t=comparar(m,'gasto');
 assert.equal(t.previsto,1200000);
 assert.equal(t.real,70000);
 assert.equal(t.comparable,100000);assert.equal(t.realCerrado,20000);
 assert.equal(t.desviacion,80000);assert.equal(t.cerrados,1);
 assert.equal(t.filas[0].desviacion,80000);
 assert.equal(t.filas[1].desviacion,null);
 assert.equal(comparar(m,'ingreso').desviacion,10000);
});
test('evolución del ahorro: saldo previsto y real son curvas independientes',()=>{
 const plan=planAhorro(d,2027,ahora),p=evolucionAhorro(plan,ahora);
 assert.equal(plan.saldoInicial,1660000);
 assert.deepEqual(p[0],{etiqueta:'Inicio',real:1660000,previsto:1660000});
 assert.deepEqual(p[1],{etiqueta:'ene*',real:1600000,previsto:1690000});
 assert.equal(p[1].real-p[1].previsto,-90000);
 assert.deepEqual(p[2],{etiqueta:'feb',real:null,previsto:1720000});
 assert.equal(p.at(-1).previsto,2020000);
 assert.equal(p.at(-1).real,null);
 assert.equal(plan.proyeccion,1960000);
});
test('una aportación real actualiza el saldo inmediatamente sin duplicarse en la proyección',()=>{
 const x=structuredClone(d);
 x.movimientos.push({fecha:mes,tipo:'traspaso',id_cuenta:'p',id_cuenta_destino:'a',importe:300});
 x.vista_saldos_cuentas[0].saldo_actual+=300;
 x.vista_resumen_mensual[0].saldo_ahorro+=300;
 x.vista_resumen_mensual[0].ahorro_neto_real+=300;
 const p=planAhorro(x,2027,ahora);
 assert.equal(p.actual,1630000);assert.equal(p.proyeccion,1960000);
 assert.equal(evolucionAhorro(p,ahora)[1].real,1630000);
 assert.equal(evolucionAhorro(p,ahora)[1].previsto,1690000);
});
test('distribución real y prevista: cada quesito suma su propia métrica y omite ceros',()=>{
 const m=resumenEjercicio(d,2027,ahora),t=estadisticasGastos(m,{nivel:'subgrupos'});
 const r=distribucionGastos(t,'real'),p=distribucionGastos(t,'previsto');
 assert.equal(r.total,20000);assert.equal(p.total,30000);
 assert.equal(r.categorias.find(c=>c.nombre==='Vehículo').valor,10000);
 assert.equal(p.categorias.find(c=>c.nombre==='Vehículo').valor,10000);
 assert.equal(r.categorias.reduce((s,c)=>s+c.porcentajeDistribucion,0),100);
 assert.ok(Math.abs(p.categorias.reduce((s,c)=>s+c.porcentajeDistribucion,0)-100)<0.00001);
 const porMes=estadisticasGastos(seleccionarPeriodo(m,'mes',1),{nivel:'partidas'},m);
 const prev=distribucionGastos(porMes,'previsto');
 assert.equal(prev.total,15000);assert.ok(!prev.categorias.some(c=>c.nombre==='Taller'));
});
test('quesito solo en grupos/subgrupos y valores según periodo; por partidas solo lista',()=>{
 for(const nivel of ['grupos','subgrupos']){
  const html=vistaAnalitica(d,{anio:2027,periodo:'mes',mes:1,seccion:'gastos',nivel,metrica:'previsto'});
  assert.match(html,/class="analitica-quesito"/);
  assert.match(html,/Presupuesto de gastos · Enero 2027/);assert.doesNotMatch(html,/Desviación|Gasto real registrado/);
 }
 const lista=vistaAnalitica(d,{anio:2027,periodo:'mes',mes:1,seccion:'gastos',nivel:'partidas',metrica:'previsto'});
 assert.doesNotMatch(lista,/class="analitica-quesito"/);
 assert.match(lista,/analitica-distribucion-fila/);
 const ahorro=vistaAnalitica(d,{anio:2027,periodo:'anio',seccion:'ahorro'});
 assert.match(ahorro,/Saldo previsto/);assert.match(ahorro,/Saldo real/);assert.doesNotMatch(ahorro,/Objetivo hasta hoy|Objetivo anual completo/);
 assert.match(ahorro,/Resultados a día de hoy/);assert.match(ahorro,/Objetivo anual/);
 assert.match(ahorro,/Saldo al empezar 2027/);
 const presupuesto=vistaAnalitica(d,{anio:2027,periodo:'anio',seccion:'comparativa'});
 assert.match(presupuesto,/Desviación al cierre/);
 assert.match(presupuesto,/Sin meses cerrados/);
});
