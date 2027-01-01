import test from 'node:test';
import assert from 'node:assert/strict';
import {resumenMes,anual,importeSugerido} from '../src/utilidades/finanzas.js';
import {cent,shiftMonth,monthOf,esc,monthName,euro} from '../src/utilidades/formato.js';
import {vistaInicio} from '../src/modulos/inicio/vista.js';
const mes='2030-01-01';
const datos={ejercicios:[{anio:2030,fecha_inicio:mes}],cuentas:[{id:'p',tipo:'pagos'},{id:'a',tipo:'ahorro'}],
 vista_saldos_mensuales:[{mes,id_cuenta:'p',tipo:'pagos',saldo_inicio:10,saldo_registrado:450},{mes,id_cuenta:'a',tipo:'ahorro',saldo_inicio:1000,saldo_registrado:1100}],
 vista_resumen_mensual:[{mes,saldo_pagos:450,saldo_ahorro:1100,ingresos_previstos:600,gastos_previstos:210,ingresos_reales:600,gastos_reales:50,gastos_pendientes:160,ingresos_pendientes:0,ahorro_neto_real:100,objetivo_traspaso_mensual:80}],
 vista_control_mensual:[{mes,partida:'Alimentación',importe_previsto:120,importe_real:50,pendiente_previsto:70,desviacion:70,numero_movimientos:2,orden:10}],
 movimientos:[{fecha:mes,tipo:'traspaso',id_cuenta:'p',id_cuenta_destino:'a',importe:100},{fecha:mes,tipo:'gasto',id_cuenta:'p',importe:20},{fecha:mes,tipo:'gasto',id_cuenta:'p',importe:30}]};
test('el dinero libre no resta un margen oculto',()=>assert.equal(resumenMes(datos,mes).dineroLibre,29000));
test('el real de una partida se entrega acumulado desde la vista',()=>assert.equal(resumenMes(datos,mes).partidas[0].real,5000));
test('la aportación excluye gastos e ingresos',()=>assert.equal(resumenMes(datos,mes).aportado,10000));
test('el plan por ejercicio y la desviación abierta',()=>{let x=anual(datos,'2030','2030-01-01')[0];assert.equal(x.ahorroPrevisto,40000);assert.equal(x.proyeccion,139000);assert.equal(x.ahorroReal,10000);assert.equal(x.desviacion,-30000);assert.equal(anual(datos,'2030','2030-01-01')[1].desviacion,null);});
test('formato de fechas y escape HTML',()=>{assert.equal(shiftMonth('2030-12-01',1),'2031-01-01');assert.equal(cent('10.20'),1020);assert.equal(esc('<script>'),'&lt;script&gt;');});

test('retiradas y aportaciones se distinguen sin duplicar movimientos',()=>{
 const d=structuredClone(datos);
 d.movimientos.push({fecha:mes,tipo:'traspaso',id_cuenta:'a',id_cuenta_destino:'p',importe:60});
 d.movimientos.push({fecha:mes,tipo:'gasto',id_cuenta:'a',importe:25});
 d.movimientos.push({fecha:mes,tipo:'ingreso',id_cuenta:'a',importe:40});
 d.vista_resumen_mensual[0].gastos_reales=75;
 d.vista_resumen_mensual[0].ingresos_reales=640;
 d.vista_resumen_mensual[0].ahorro_neto_real=55;
 const r=resumenMes(d,mes);
 assert.equal(r.aportado,14000);assert.equal(r.retirado,8500);assert.equal(r.ahorroNeto,5500);
 assert.equal(r.entradasRegistradas,70000);assert.equal(r.salidasRegistradas,17500);
});

test('importe sugerido: resta lo gastado y excluye extraordinarios',()=>{
 assert.equal(importeSugerido({grupo:'Fijos',pendiente_previsto:'88.20'}),88.2);
 assert.equal(importeSugerido({grupo:'Variables',pendiente_previsto:'90.00'}),90);
 assert.equal(importeSugerido({grupo:'Extraordinarios',pendiente_previsto:'50.00'}),'');
 assert.equal(importeSugerido({grupo:'Fijos',pendiente_previsto:0}),'');
});
test('mes con capitalización española',()=>assert.equal(monthName(mes),'Enero de 2030'));
test('el saldo real no modifica el plan y el futuro no muestra desviación ficticia',()=>{
 const d=structuredClone(datos),a=anual(d,'2030','2030-01-15');
 d.vista_resumen_mensual[0].ahorro_neto_real=-40;
 d.vista_resumen_mensual[0].saldo_ahorro=960;
 const b=anual(d,'2030','2030-01-15');
 assert.equal(a[0].ahorroPrevisto,b[0].ahorroPrevisto);
 assert.equal(b[0].ahorroReal,-4000);
 assert.equal(b[0].desviacion,-44000);
 assert.equal(b[1].ahorroReal,null);
});

test('los totales del mes añaden solo los importes previstos todavía pendientes',()=>{
 const d=structuredClone(datos);
 d.vista_resumen_mensual[0].ingresos_pendientes=200;
 const r=resumenMes(d,mes);
 assert.equal(r.entradasTotales,80000);
 assert.equal(r.salidasTotales,31000);
 assert.equal(r.entradasRegistradas,60000);
 assert.equal(r.salidasRegistradas,15000);
 d.vista_resumen_mensual[0].gastos_pendientes=0;
 d.vista_resumen_mensual[0].ingresos_pendientes=0;
 const cerrado=resumenMes(d,mes);
 assert.equal(cerrado.salidasTotales,cerrado.salidasRegistradas);
 assert.equal(cerrado.entradasTotales,cerrado.entradasRegistradas);
});

test('inicio: total ingresos y gastos, resultado del mes y reales registrados',()=>{
 const r=resumenMes(datos,mes);
 const html=vistaInicio(r);
 assert.match(html,/Total ingresos<\/span>/);
 assert.match(html,/Total gastos<\/span>/);
 assert.doesNotMatch(html,/Total ingresos y entradas|Total gastos y salidas/);
 assert.equal((html.match(/Real registrado:/g)||[]).length,2);
 assert.ok(html.includes('Resultado del mes</span><strong class="positive">'+euro(r.entradasTotales-r.salidasTotales)));
 const negativo=vistaInicio({...r,salidasTotales:r.entradasTotales+12345});
 assert.ok(negativo.includes('Resultado del mes</span><strong class="negative">'+euro(-12345)));
});
