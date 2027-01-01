import test from 'node:test';
import assert from 'node:assert/strict';
import {resumenMes,anual,importeSugerido} from '../src/utilidades/finanzas.js';
import {cent,shiftMonth,monthOf,esc,monthName,euro,signed} from '../src/utilidades/formato.js';
import {vistaInicio} from '../src/modulos/inicio/vista.js';
import {vistaPresupuesto} from '../src/modulos/presupuesto/vista.js';
import {vistaConfiguracion} from '../src/modulos/configuracion/vista.js';
const mes='2030-01-01';
const datos={ejercicios:[{anio:2030,fecha_inicio:mes}],cuentas:[{id:'p',tipo:'pagos'},{id:'a',tipo:'ahorro'}],
 vista_saldos_mensuales:[{mes,id_cuenta:'p',tipo:'pagos',saldo_inicio:10,saldo_registrado:450},{mes,id_cuenta:'a',tipo:'ahorro',saldo_inicio:1000,saldo_registrado:1100}],
 vista_resumen_mensual:[{mes,saldo_pagos:450,saldo_ahorro:1100,ingresos_previstos:600,gastos_previstos:210,ingresos_reales:600,gastos_reales:50,gastos_pendientes:160,ingresos_pendientes:0,ahorro_neto_real:100,objetivo_traspaso_mensual:80}],
 vista_control_mensual:[{mes,partida:'Alimentación',importe_previsto:120,importe_real:50,pendiente_previsto:70,desviacion:70,numero_movimientos:2,orden:10}],
 movimientos:[{fecha:mes,tipo:'traspaso',id_cuenta:'p',id_cuenta_destino:'a',importe:100},{fecha:mes,tipo:'gasto',id_cuenta:'p',importe:20},{fecha:mes,tipo:'gasto',id_cuenta:'p',importe:30}]};
test('el dinero libre no resta un margen oculto',()=>assert.equal(resumenMes(datos,mes,mes).dineroLibre,29000));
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

test('importe sugerido: resta lo gastado, también en extraordinarios presupuestados',()=>{
 assert.equal(importeSugerido({grupo:'Fijos',pendiente_previsto:'88.20'}),88.2);
 assert.equal(importeSugerido({grupo:'Variables',pendiente_previsto:'90.00'}),90);
 assert.equal(importeSugerido({grupo:'Extraordinarios',pendiente_previsto:'50.00'}),50);
 assert.equal(importeSugerido({grupo:'Fijos',pendiente_previsto:0}),'');
});
test('mes y año sin preposición en todas las vistas',()=>{assert.equal(monthName(mes),'Enero 2030');assert.equal(monthName('2030-02-01'),'Febrero 2030');assert.equal(monthName('2030-12-01'),'Diciembre 2030');});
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
 assert.match(html,/<div class="resumen-detalle"><div class="resumen-total"><span>Aportación al ahorro<\/span>/);
 assert.ok(html.includes('Resultado del mes</span><strong class="positive">'+euro(r.entradasTotales-r.salidasTotales)));
 const negativo=vistaInicio({...r,salidasTotales:r.entradasTotales+12345});
 assert.ok(negativo.includes('Resultado del mes</span><strong class="negative">'+euro(-12345)));
});

const mesJunio='2030-06-01',ahoraEnero='2030-01-01';
function ejemploExtra(){
 const d=structuredClone(datos);
 d.vista_resumen_mensual.push({mes:mesJunio,ingresos_previstos:5272.03,ingresos_reales:0,ingresos_pendientes:5272.03,gastos_pendientes:1500,gastos_previstos:1500,gastos_reales:0,saldo_pagos:450,saldo_ahorro:1100});
 d.vista_control_mensual.push({mes:mesJunio,id_partida:'nom',partida:'Nómina',tipo:'ingreso',grupo:'Ingresos',importe_previsto:2500.60,importe_real:0,pendiente_previsto:2500.60},{mes:mesJunio,id_partida:'extra',partida:'Extra',tipo:'ingreso',grupo:'Ingresos para ahorro',importe_previsto:2771.43,importe_real:0,pendiente_previsto:2771.43});
 d.vista_saldos_mensuales.push({mes:mesJunio,tipo:'pagos',nombre:'Pagos',saldo_registrado:450},{mes:mesJunio,tipo:'ahorro',nombre:'Ahorro',saldo_registrado:1100});
 return d;
}
test('mes futuro: suma nómina y extra íntegramente, sin descontar ahorro previsto',()=>{
 const d=ejemploExtra(),r=resumenMes(d,mesJunio,ahoraEnero);
 assert.equal(r.pagosPrevistos,527203);
 assert.equal(r.dineroLibre,377203);
 assert.equal(r.entradasTotales,527203);
 assert.equal(r.salidasTotales,150000);
 assert.equal(r.ahorroNeto,0);
 const html=vistaInicio(r);
 assert.doesNotMatch(html,/Incluye traspaso previsto a ahorro/);
 assert.ok(html.includes('<strong class="amount ">'+euro(527203)));
 assert.ok(html.includes('Previsto antes de gastos'));
 assert.ok(html.includes('Saldo real registrado'));
 assert.doesNotMatch(html,/Previsión a fin de mes/);
});
test('mes futuro siguiente al cerrado: conserva el saldo pendiente de pagos real',()=>{
 const d=ejemploExtra();
 d.vista_resumen_mensual.push({mes:'2030-05-01',cerrado:true,saldo_pagos:42});
 assert.equal(resumenMes(d,mesJunio,ahoraEnero).pagosPrevistos,531403);
});
test('mes abierto: suma ingresos pendientes una sola vez, no anticipa su cobro en el saldo bancario',()=>{
 const d=ejemploExtra(),r=resumenMes(d,mesJunio,mesJunio);
 assert.equal(r.saldoPagos,45000);
 assert.equal(r.dineroLibre,422203);
 assert.equal(r.disponibleRegistrado,-105000);
});
test('extra cobrada y traspasada: solo se descuenta el traspaso real',()=>{
 const d=ejemploExtra(),f=d.vista_resumen_mensual.at(-1),p=d.vista_control_mensual.at(-1);
 f.ingresos_reales=2771.43;f.ingresos_pendientes=2500.60;f.ahorro_neto_real=2771.43;
 p.importe_real=2771.43;p.pendiente_previsto=0;
 d.movimientos.push({fecha:'2030-06-01',tipo:'ingreso',id_partida:'extra',id_cuenta:'p',importe:2771.43},{fecha:'2030-06-02',tipo:'traspaso',id_cuenta:'p',id_cuenta_destino:'a',importe:2771.43});
 const r=resumenMes(d,mesJunio,'2030-06-02');
 assert.equal(r.salidasRegistradas,277143);assert.equal(r.salidasTotales,427143);assert.equal(r.ahorroNeto,277143);
});
test('extra ingresada directamente en ahorro: figura como destinada a ahorro sin duplicar movimientos',()=>{
 const d=ejemploExtra(),f=d.vista_resumen_mensual.at(-1),p=d.vista_control_mensual.at(-1);
 f.ingresos_reales=2771.43;f.ingresos_pendientes=2500.60;f.ahorro_neto_real=2771.43;
 p.importe_real=2771.43;p.pendiente_previsto=0;
 d.movimientos.push({fecha:'2030-06-01',tipo:'ingreso',id_partida:'extra',id_cuenta:'a',importe:2771.43});
 const r=resumenMes(d,mesJunio,mesJunio);
 assert.equal(r.aportado,277143);assert.equal(r.salidasTotales,427143);assert.equal(r.ahorroNeto,277143);
});
test('traspaso ordinario anterior y extra cobrada: no se descuenta la extra sin traspasarla',()=>{
 const d=ejemploExtra(),f=d.vista_resumen_mensual.at(-1),p=d.vista_control_mensual.at(-1);
 f.ingresos_reales=2771.43;f.ingresos_pendientes=2500.60;p.importe_real=2771.43;p.pendiente_previsto=0;
 d.movimientos.push({fecha:'2030-06-01',tipo:'traspaso',id_cuenta:'p',id_cuenta_destino:'a',importe:300},{fecha:'2030-06-02',tipo:'ingreso',id_partida:'extra',id_cuenta:'p',importe:2771.43});
 const r=resumenMes(d,mesJunio,'2030-06-02');
 assert.equal(r.salidasRegistradas,30000);
 assert.equal(r.salidasTotales,180000);
});

test('inicio: ahorro real no sube por proyecciones ni por cambiar de mes',()=>{
 const d=ejemploExtra();
 d.vista_saldos_mensuales.find(c=>c.mes===mesJunio&&c.tipo==='ahorro').id_cuenta='a';
 d.vista_saldos_mensuales.find(c=>c.mes===mesJunio&&c.tipo==='ahorro').saldo_registrado=17004.20;
 d.vista_saldos_cuentas=[{id:'a',tipo:'ahorro',saldo_actual:16000}];
 const r=resumenMes(d,mesJunio,ahoraEnero);
 assert.equal(r.cuentas.find(c=>c.tipo==='ahorro').saldo,1600000);
 const html=vistaInicio(r);
 assert.ok(html.includes(euro(1600000)));
 assert.ok(!html.includes(euro(1700420)));
 // Una aportación efectivamente registrada sí cambia la cuenta de ahorro.
 d.vista_saldos_cuentas[0].saldo_actual=16300;
 assert.equal(resumenMes(d,mesJunio,ahoraEnero).cuentas.find(c=>c.tipo==='ahorro').saldo,1630000);
});

test('inicio: ingresos positivos, gastos con signo menos, retirada negativa y resultados por signo',()=>{
 const r={...resumenMes(datos,mes),objetivo:30000,aportado:0,retirado:60000,ahorroNeto:-60000,ingresosReales:250060,ingresosPendientes:0,gastosReales:173250,gastosPendientes:86750,entradasTotales:250060,salidasTotales:260000,entradasRegistradas:250060,salidasRegistradas:173250};
 const html=vistaInicio(r);
 assert.ok(html.includes('Objetivo habitual</span><strong class="objetivo">'+euro(30000)));
 assert.ok(html.includes('Aportado realmente</span><strong class="">'+euro(0)));
 assert.ok(html.includes('Retirado del ahorro</span><strong class="negative">'+euro(-60000)));
 assert.ok(html.includes('Ahorro neto real</span><strong class="negative">'+euro(-60000)));
 assert.ok(html.includes('Total ingresos</span><strong class="positive">'+euro(250060)));
 assert.ok(html.includes('Total gastos</span><strong class="negative">'+euro(-260000)));
 assert.ok(html.includes('Real registrado:</span><span class="negative">'+euro(-173250)));
 assert.ok(html.includes('Real registrado:</span><span class="positive">'+euro(250060)));
 assert.ok(html.includes('Resultado del mes</span><strong class="negative">'+euro(-9940)));
 assert.match(html,/class="ahorro-destacado total-destacado total-negativo"/);
 assert.match(html,/class="resumen-total resultado total-destacado total-negativo"/);
 const aporte=vistaInicio({...r,aportado:30000,retirado:0,ahorroNeto:30000,salidasTotales:200000});
 assert.ok(aporte.includes('Aportado realmente</span><strong class="positive">'+euro(30000)));
 assert.match(aporte,/class="ahorro-destacado total-destacado total-positivo"/);
 assert.match(aporte,/class="resumen-total resultado total-destacado total-positivo"/);
 const cero=vistaInicio({...r,retirado:0,ahorroNeto:0,salidasTotales:250060});
 assert.ok(cero.includes('Retirado del ahorro</span><strong class="">'+euro(0)));
 assert.ok(cero.includes('Ahorro neto real</span><strong class="">'+euro(0)));
 assert.ok(cero.includes('Resultado del mes</span><strong class="">'+euro(0)));
 assert.match(cero,/class="ahorro-destacado total-destacado total-neutro"/);
 assert.match(cero,/class="resumen-total resultado total-destacado total-neutro"/);
 const sinGastos=vistaInicio({...r,gastosReales:0,gastosPendientes:0,salidasTotales:0,salidasRegistradas:0});
 assert.ok(sinGastos.includes('Total gastos</span><strong class="">'+euro(0)));
 assert.ok(sinGastos.includes('Real registrado:</span><span class="">'+euro(0)));
 assert.ok(sinGastos.includes('Resultado del mes</span><strong class="positive">'+euro(250060)));
});

test('un mes con paga extra y bonus: ambos se suman íntegros al saldo anterior cerrado',()=>{
 const d=ejemploExtra(),f=d.vista_resumen_mensual.at(-1),bonus=2350.36;
 f.ingresos_previstos+=bonus;f.ingresos_pendientes+=bonus;
 d.vista_control_mensual.push({mes:mesJunio,id_partida:'bonus',partida:'Bonus',tipo:'ingreso',grupo:'Ingresos para ahorro',importe_previsto:bonus,importe_real:0,pendiente_previsto:bonus});
 d.vista_resumen_mensual.push({mes:'2030-05-01',cerrado:true,saldo_pagos:200});
 const r=resumenMes(d,mesJunio,ahoraEnero);
 assert.equal(r.pagosPrevistos,782239);assert.equal(r.entradasTotales,762239);
 assert.equal(r.dineroLibre,632239);assert.equal(r.salidasTotales,150000);
});
test('paga extra ya cobrada y no traspasada: permanece en el saldo de pagos',()=>{
 const d=ejemploExtra(),f=d.vista_resumen_mensual.at(-1),p=d.vista_control_mensual.at(-1);
 f.ingresos_reales=2771.43;f.ingresos_pendientes=2500.60;f.saldo_pagos=2771.43;p.importe_real=2771.43;p.pendiente_previsto=0;
 d.movimientos.push({fecha:'2030-06-01',tipo:'ingreso',id_partida:'extra',id_cuenta:'p',importe:2771.43});
 const previo=resumenMes(d,mesJunio,mesJunio);
 assert.equal(previo.pagosPrevistos,527203);assert.equal(previo.salidasTotales,150000);assert.equal(previo.aportado,0);
 d.movimientos.push({fecha:'2030-06-01',tipo:'traspaso',id_cuenta:'p',id_cuenta_destino:'a',importe:2771.43});
 f.saldo_pagos=0;f.ahorro_neto_real=2771.43;
 const posterior=resumenMes(d,mesJunio,mesJunio);
 assert.equal(posterior.pagosPrevistos,250060);assert.equal(posterior.salidasTotales,427143);assert.equal(posterior.aportado,277143);
});

test('traspaso registrado: presupuesto actualizado y conciliación con saldo inicial',()=>{
 const d={ejercicios:[{anio:2030}],cuentas:[{id:'p',tipo:'pagos'},{id:'a',tipo:'ahorro'}],
 vista_saldos_mensuales:[{mes,id_cuenta:'p',tipo:'pagos',saldo_inicio:50,saldo_registrado:550},{mes,id_cuenta:'a',tipo:'ahorro',saldo_inicio:1000,saldo_registrado:800}],
 vista_resumen_mensual:[{mes,ingresos_previstos:1000,gastos_previstos:1220,ingresos_reales:1000,gastos_reales:700,ingresos_pendientes:0,gastos_pendientes:520,saldo_pagos:550,saldo_ahorro:800,ahorro_neto_real:-200}],
 vista_control_mensual:[{mes,id_partida:'nom',partida:'Nómina',tipo:'ingreso',grupo:'Ingresos',activa_maestro:true,activa_ejercicio:true,importe_previsto:1000,importe_real:1000,pendiente_previsto:0,numero_movimientos:1,orden:0}],
 movimientos:[{id:'m1',fecha:mes,tipo:'ingreso',id_partida:'nom',id_cuenta:'p',importe:1000},{id:'t1',fecha:mes,tipo:'traspaso',id_cuenta:'a',id_cuenta_destino:'p',importe:200},{id:'g1',fecha:mes,tipo:'gasto',id_cuenta:'p',importe:700}]};
 const r=resumenMes(d,mes,mes);
 assert.equal(r.traspasosEntradaTotal,20000);
 assert.equal(r.ingresosReales,100000);assert.equal(r.entradasRegistradas,120000);
 assert.equal(r.entradasTotales-r.salidasTotales,-2000);
 assert.equal(r.saldoInicioPagos,5000);assert.equal(r.dineroLibre,3000);
 const html=vistaPresupuesto(r,'todo');
 assert.match(html,/Traspaso entre cuentas/);
 assert.ok(html.includes('class="positive">'+signed(20000)));
 assert.ok(html.includes('<span>Cobrado</span><strong class="positive">'+euro(120000)));
 assert.equal(r.traspasosPorCuenta.find(c=>c.id==='p').neto,20000);
 assert.equal(r.traspasosPorCuenta.find(c=>c.id==='a').neto,-20000);
 assert.equal(r.traspasosPorCuenta.reduce((s,c)=>s+c.neto,0),0);
 assert.ok(html.includes('Estimado al cierre</span><strong class="negative">'+euro(-2000)));
 assert.ok(html.includes('Previsto inicial</span><strong class="negative">'+euro(-22000)));
 const inicio=vistaInicio(r);
 assert.ok(inicio.includes('Saldo inicial de pagos</span><strong class="">+'+euro(5000)));
 assert.equal(d.movimientos.length,3);
});
test('traspasos entre cuentas de pagos no se cuentan dos veces, y otras cuentas sí se reflejan',()=>{
 const d=structuredClone(datos);
 d.cuentas.push({id:'p2',tipo:'pagos'},{id:'o',tipo:'otra'});
 d.movimientos.push({fecha:mes,tipo:'traspaso',id_cuenta:'o',id_cuenta_destino:'p',importe:35},{fecha:mes,tipo:'traspaso',id_cuenta:'p',id_cuenta_destino:'p2',importe:50},{fecha:mes,tipo:'traspaso',id_cuenta:'p2',id_cuenta_destino:'o',importe:20});
 const r=resumenMes(d,mes,mes);
 assert.equal(r.traspasosEntradaTotal,3500);assert.equal(r.traspasosSalidaTotal,12000);
 assert.equal(r.entradasRegistradas,63500);assert.equal(r.salidasRegistradas,17000);
 const html=vistaPresupuesto(r,'todo');
 assert.match(html,/Traspaso entre cuentas/);
 assert.equal(r.traspasosPorCuenta.reduce((s,c)=>s+c.neto,0),0);
 assert.equal(r.traspasosNetoPagos,-8500);
});

test('traspasos recibidos en ingresos y aportaciones en ahorro, sin alterar gastos',()=>{
 const d=structuredClone(datos);
 d.cuentas[0].nombre='Cuenta de pagos';d.cuentas[1].nombre='Cuenta de ahorro';
 d.movimientos.push({id:'retirada',tipo:'traspaso',fecha:mes,id_cuenta:'a',id_cuenta_destino:'p',importe:60});
 const r=resumenMes(d,mes,mes);
 assert.equal(r.traspasosNetoPagos,-4000);
 assert.equal(r.traspasosPorCuenta[0].neto,-4000);
 assert.equal(r.traspasosPorCuenta[1].neto,4000);
 const html=vistaPresupuesto(r,'todo');
 assert.match(html,/Traspaso entre cuentas/);
 assert.match(html,/Aportación al ahorro/);
 assert.ok(html.includes('data-action="editar-traspaso" data-direccion="entrada"'));
 assert.ok(html.includes('<span>Cobrado</span><strong class="positive">'+euro(66000)));
 assert.equal(r.objetivoAhorroMes,8000);
 assert.equal(r.aportado,10000);
 assert.ok(html.includes('<span>Pagado</span><strong class="negative">'+euro(-5000)));
 assert.ok(vistaInicio(r).includes('Aportación al ahorro</span><strong class="negative">'+euro(-10000)));
 const futuro=resumenMes(d,'2030-02-01',mes);
 assert.match(vistaPresupuesto(futuro,'todo'),/Traspaso entre cuentas/);
 assert.equal(futuro.traspasosPorCuenta.reduce((s,c)=>s+c.neto,0),0);
 assert.match(vistaPresupuesto(futuro,'todo'),/data-action="nuevo-traspaso" data-direccion="entrada" disabled/);
});

test('la aportación prevista suma objetivo habitual y extras destinadas al ahorro sin mover dinero',()=>{
 const d=ejemploExtra();d.vista_resumen_mensual.at(-1).objetivo_traspaso_mensual=300;
 const r=resumenMes(d,mesJunio,ahoraEnero);
 assert.equal(r.objetivoAhorroMes,307143);
 assert.equal(r.pagosPrevistos,527203);
 assert.equal(r.aportado,0);
 const html=vistaPresupuesto(r,'todo');
 assert.ok(html.includes('<small>Previsto</small><b class="objetivo">'+euro(307143)));
 assert.ok(html.includes('<small>Pendiente</small><b>'+euro(307143)));
 assert.match(html,/Ahorro del mes/);
});

test('inicio: selector y cuentas de banco agrupados sin cambiar sus colores ni unir el dinero libre',()=>{
 const r=resumenMes(datos,mes,mes);
 const selector='<div class="monthbar"><select id="selector-mes"><option>Enero 2030</option></select></div>';
 const html=vistaInicio(r,selector);
 const cabecera=html.split('<section class="inicio-cabecera"')[1].split('</section>')[0];
 assert.ok(cabecera.includes(selector));
 assert.match(cabecera,/card account payments/);
 assert.match(cabecera,/card account saving/);
 assert.doesNotMatch(cabecera,/Dinero libre del mes/);
 assert.match(html,/card hero/);
 assert.equal((html.match(/id="selector-mes"/g)||[]).length,1);
});

test('editar ahorro de un mes futuro no cambia el objetivo habitual, los saldos ni los demás meses',()=>{
 const d=ejemploExtra();d.vista_resumen_mensual.at(-1).objetivo_traspaso_mensual=300;
 const original=resumenMes(d,mesJunio,ahoraEnero),enero=resumenMes(d,ahoraEnero,ahoraEnero);
 d.presupuesto_traspasos_mensual=[{mes:mesJunio,tipo:'ahorro',importe_previsto:500}];
 const ajuste=resumenMes(d,mesJunio,ahoraEnero),otro=resumenMes(d,ahoraEnero,ahoraEnero);
 assert.equal(ajuste.objetivoAhorroMes,50000);assert.equal(ajuste.objetivoAhorroBase,307143);
 assert.equal(ajuste.objetivo,30000);assert.equal(ajuste.ahorroAjustado,true);assert.equal(ajuste.aportado,0);
 assert.equal(ajuste.pagosPrevistos,original.pagosPrevistos);assert.equal(ajuste.saldoAhorro,original.saldoAhorro);
 assert.equal(otro.objetivoAhorroMes,enero.objetivoAhorroMes);
 const html=vistaPresupuesto(ajuste,'todo',{direccionTraspaso:'ahorro',modo:'lapiz'});
 assert.match(html,/data-action="nuevo-traspaso" data-direccion="ahorro" disabled/);
 assert.doesNotMatch(html,/data-action="editar-traspaso" data-direccion="ahorro" disabled/);
 assert.match(html,/data-previsto-traspaso-form/);assert.match(html,/name="importe" value="500"/);
 assert.match(html,/Restaurar previsto habitual/);assert.doesNotMatch(html,/Registrar traspaso real/);
 assert.match(vistaInicio(ajuste),/Objetivo de este mes/);
 d.presupuesto_traspasos_mensual[0].importe_previsto=0;
 assert.equal(resumenMes(d,mesJunio,ahoraEnero).objetivoAhorroMes,0);
 d.presupuesto_traspasos_mensual=[];
 assert.equal(resumenMes(d,mesJunio,ahoraEnero).objetivoAhorroMes,original.objetivoAhorroMes);
});
test('un traspaso de entrada previsto anticipa liquidez sin crear saldo real ni ingreso patrimonial',()=>{
 const d=structuredClone(datos),original=resumenMes(d,mes,mes);
 d.presupuesto_traspasos_mensual=[{mes,tipo:'entrada',importe_previsto:100}];
 const r=resumenMes(d,mes,mes);
 assert.equal(r.traspasoEntradaPendiente,10000);assert.equal(r.ingresosPresupuesto,original.ingresosPrevistos+10000);
 assert.equal(r.entradasTotales,original.entradasTotales+10000);assert.equal(r.entradasRegistradas,original.entradasRegistradas);
 assert.equal(r.saldoPagos,original.saldoPagos);assert.equal(r.saldoAhorro,original.saldoAhorro);
 assert.equal(anual(d,'2030',mes)[0].proyeccion,anual(datos,'2030',mes)[0].proyeccion);
 assert.match(vistaPresupuesto(r,'pendientes'),/Traspaso entre cuentas/);
 const html=vistaPresupuesto(r,'todo',{direccionTraspaso:'entrada',modo:'lapiz'});
 assert.match(html,/data-previsto-traspaso-form/);assert.match(html,/Registrar traspaso real/);
});

test('configuración: objetivo habitual y ajustes de ahorro mensuales están disponibles sin duplicarlos',()=>{
 const d=structuredClone(datos);
 d.ejercicios[0].objetivo_traspaso_mensual=80;
 d.partidas=[{id:'vet',nombre:'Veterinario Lucy',grupo:'Extraordinarios',tipo:'gasto',activa:true,orden:1}];
 d.presupuesto_base=[{ejercicio:2030,id_partida:'vet',importe_previsto:0,meses:[],activa:true}];
 d.vista_control_mensual.push({mes,id_partida:'vet',partida:'Veterinario Lucy',tipo:'gasto',grupo:'Extraordinarios',activa_maestro:true,activa_ejercicio:true,importe_previsto:0,orden:1});
 d.presupuesto_traspasos_mensual=[{mes,tipo:'ahorro',importe_previsto:500}];
 const r=resumenMes(d,mes,mes);
 const base=vistaConfiguracion(d,r,'base',2030,1),mensual=vistaConfiguracion(d,r,'mensual',2030,1);
 assert.match(base,/Objetivo habitual de ahorro/);assert.match(base,/data-action="editar-objetivo-ahorro" data-year="2030"/);
 assert.match(base,/data-action="editar-base" data-id="vet"/);
 assert.match(mensual,/data-action="editar-mes" data-id="vet"/);
 assert.match(mensual,/Aportación al ahorro/);assert.match(mensual,/data-action="editar-prevision-traspaso" data-direccion="ahorro"/);
 assert.ok(mensual.includes(euro(50000)));
});
test('el ahorro histórico conserva el saldo al mes y el siguiente arrastra solo el real',()=>{
 const d=structuredClone(datos),febrero='2030-02-01',marzo='2030-03-01';
 d.vista_resumen_mensual[0]={...d.vista_resumen_mensual[0],cerrado:true,saldo_pagos:50,saldo_ahorro:16100};
 d.vista_saldos_mensuales=[{mes,id_cuenta:'p',tipo:'pagos',saldo_inicio:0,saldo_registrado:50},{mes,id_cuenta:'a',tipo:'ahorro',saldo_inicio:16000,saldo_registrado:16100},{mes:febrero,id_cuenta:'a',tipo:'ahorro',saldo_inicio:16100,saldo_registrado:16200},{mes:febrero,id_cuenta:'p',tipo:'pagos',saldo_inicio:50,saldo_registrado:40},{mes:marzo,id_cuenta:'a',tipo:'ahorro',saldo_inicio:16200,saldo_registrado:16200}];
 d.vista_resumen_mensual.push({mes:febrero,saldo_pagos:40,saldo_ahorro:16200,ingresos_previstos:2500.60,ingresos_pendientes:0});
 d.vista_saldos_cuentas=[{id:'a',tipo:'ahorro',saldo_actual:16200}];
 assert.equal(resumenMes(d,febrero,mes).pagosPrevistos,255060);
 assert.equal(resumenMes(d,mes,febrero).cuentas.find(c=>c.tipo==='ahorro').saldo,1610000);
 assert.equal(resumenMes(d,febrero,febrero).cuentas.find(c=>c.tipo==='ahorro').saldo,1620000);
 assert.equal(resumenMes(d,marzo,febrero).cuentas.find(c=>c.tipo==='ahorro').saldo,1620000);
});
test('catálogo: grupos y subtipos personalizados son visibles y no afectan al importe ni a su signo',()=>{
 const d=structuredClone(datos);
 d.partidas=[{id:'comida',nombre:'Comida',grupo:'Personal',tipo:'gasto',id_subtipo:'s1',activa:true,orden:1}];
 d.grupos_partidas=[{tipo:'gasto',nombre:'Personal'},{tipo:'ingreso',nombre:'Ingresos'}];
 d.subtipos_partidas=[{id:'s1',tipo:'gasto',grupo:'Personal',nombre:'Alimentación',activa:true}];
 d.vista_control_mensual[0]={...d.vista_control_mensual[0],id_partida:'comida',partida:'Comida',grupo:'Personal',tipo:'gasto',activa_maestro:true,activa_ejercicio:true};
 const r=resumenMes(d,mes,mes);
 assert.equal(r.partidas[0].subtipo,'Alimentación');assert.equal(r.partidas[0].previsto,12000);assert.equal(r.partidas[0].real,5000);
 const config=vistaConfiguracion(d,r,'catalogo',2030,1);
 assert.match(config,/Nuevo grupo de gastos/);assert.match(config,/data-action="nuevo-subtipo" data-tipo="gasto" data-grupo="Personal"/);
 assert.match(config,/Alimentación/);assert.match(config,/data-action="editar-subtipo" data-id="s1"/);
 const html=vistaPresupuesto(r,'todo',null,[],null,null,'alimentacion');
 assert.match(html,/Personal/);assert.match(html,/Comida/);assert.match(html,/Alimentación/);
 assert.equal(r.saldoPagos,resumenMes(datos,mes,mes).saldoPagos);
});
test('partidas: una sola sección con carpetas, subgrupos y nombres reales, y opciones contextuales',()=>{
 const d=structuredClone(datos);
 d.grupos_partidas=[{tipo:'ingreso',nombre:'Ingresos'},{tipo:'gasto',nombre:'Maternidad',nombre_visible:'Familia'},{tipo:'gasto',nombre:'Deuda'}];
 d.subtipos_partidas=[{id:'s1',tipo:'gasto',grupo:'Maternidad',nombre:'Equipamiento',activa:true},{id:'s2',tipo:'gasto',grupo:'Maternidad',nombre:'Guardería',activa:true}];
 d.partidas=[{id:'n',nombre:'Nómina',tipo:'ingreso',grupo:'Ingresos',activa:true},{id:'c',nombre:'Cuna',tipo:'gasto',grupo:'Maternidad',id_subtipo:'s1',activa:true},{id:'s',nombre:'Seguro médico',tipo:'gasto',grupo:'Maternidad',activa:true},{id:'v',nombre:'Visa',tipo:'gasto',grupo:'Deuda',activa:false}];
 const r=resumenMes(d,mes,mes);
 const menu=vistaConfiguracion(d,r,'',2030,1);
 assert.match(menu,/data-section="partidas"/);assert.doesNotMatch(menu,/data-section="catalogo"/);
 const html=vistaConfiguracion(d,r,'partidas',2030,1,new Set(),true);
 assert.ok(html.indexOf('Ingresos')<html.indexOf('Nómina'));
 assert.ok(html.indexOf('Familia')<html.indexOf('Seguro médico'));
 assert.ok(html.indexOf('Equipamiento')<html.indexOf('Cuna'));
 assert.ok(html.indexOf('Deuda')<html.indexOf('Visa'));
 assert.equal((html.match(/data-action="editar-partida" data-id="c"/g)||[]).length,1);
 assert.match(html,/data-action="editar-grupo" data-tipo="gasto" data-grupo="Maternidad"/);
 assert.match(html,/data-action="editar-partida" data-tipo="gasto" data-grupo="Maternidad" data-subtipo="s1"/);
 assert.match(html,/Fuera de vigencia/);
 const cerrado=vistaConfiguracion(d,r,'partidas',2030,1,new Set(['sub:s1']));
 assert.match(cerrado,/data-carpeta="sub:s1" >/);assert.doesNotMatch(cerrado,/data-carpeta="sub:s1" open/);
});
test('renombrar el grupo conserva la clave, el cálculo y la búsqueda por el nuevo título',()=>{
 const d=structuredClone(datos);
 d.partidas=[{id:'c',nombre:'Cuna',tipo:'gasto',grupo:'Maternidad',activa:true}];
 d.grupos_partidas=[{tipo:'gasto',nombre:'Maternidad',nombre_visible:'Familia'}];
 d.vista_control_mensual[0]={...d.vista_control_mensual[0],tipo:'gasto',grupo:'Maternidad',partida:'Cuna',id_partida:'c',activa_maestro:true,activa_ejercicio:true};
 const r=resumenMes(d,mes,mes);
 assert.equal(r.partidas[0].grupo,'Maternidad');
 assert.equal(r.partidas[0].nombre_grupo,'Familia');
 assert.equal(r.partidas[0].previsto,12000);
 assert.equal(r.saldoPagos,resumenMes(datos,mes,mes).saldoPagos);
 const html=vistaPresupuesto(r,'todo',null,[],null,null,'familia');
 assert.match(html,/group-title">Familia</);assert.match(html,/Cuna/);
});

test('vigencia: los tres niveles filtran por fechas comunes y el catálogo recupera los elementos fuera de vigencia',async()=>{
 const {vigentePartidaEjercicio,vigentePartidaMes}=await import('../src/utilidades/clasificacion.js');
 const d=structuredClone(datos);
 d.grupos_partidas=[{tipo:'gasto',nombre:'Vehículo',fecha_inicio:'2030-01-01',fecha_fin:'2030-06-30'}];
 d.subtipos_partidas=[{id:'s',tipo:'gasto',grupo:'Vehículo',nombre:'Seguro',activa:true,fecha_inicio:'2030-02-01',fecha_fin:'2030-05-31'}];
 d.partidas=[{id:'p',tipo:'gasto',grupo:'Vehículo',id_subtipo:'s',nombre:'Seguro coche',activa:true,fecha_inicio:'2030-03-01',fecha_fin:'2030-12-31'}];
 const p=d.partidas[0];
 assert.equal(vigentePartidaEjercicio(d,p,2030),true);
 assert.equal(vigentePartidaEjercicio(d,p,2031),false);
 assert.equal(vigentePartidaMes(d,p,'2030-02-01'),false);
 assert.equal(vigentePartidaMes(d,p,'2030-03-01'),true);
 assert.equal(vigentePartidaMes(d,p,'2030-06-01'),false);
 d.subtipos_partidas[0].fecha_fin='2030-03-10';
 p.fecha_inicio='2030-03-20';assert.equal(vigentePartidaMes(d,p,'2030-03-01'),false);assert.equal(vigentePartidaEjercicio(d,p,2030),false);
 const r=resumenMes(d,mes,mes);
 assert.doesNotMatch(vistaConfiguracion(d,r,'partidas',2030,1),/Editar Seguro coche/);
 assert.match(vistaConfiguracion(d,r,'partidas',2030,1,new Set(),true),/Editar Seguro coche/);
 assert.match(vistaConfiguracion(d,r,'partidas',2030,1,new Set(),true),/Fuera de vigencia/);
});
test('vigencia de una partida en el presupuesto mensual conserva importes y movimientos históricos visibles',()=>{
 const d=structuredClone(datos);
 d.grupos_partidas=[{tipo:'gasto',nombre:'Fijos'}];
 d.partidas=[{id:'p',nombre:'Seguro',tipo:'gasto',grupo:'Fijos',activa:true,fecha_inicio:'2030-02-01',orden:10}];
 const fila={...d.vista_control_mensual[0],id_partida:'p',partida:'Seguro',tipo:'gasto',grupo:'Fijos',activa_maestro:true,activa_ejercicio:true,importe_previsto:0,importe_real:0,pendiente_previsto:0,numero_movimientos:0};
 d.vista_control_mensual=[fila];
 let r=resumenMes(d,mes,mes);
 assert.equal(r.partidas[0].vigente,false);
 assert.doesNotMatch(vistaPresupuesto(r,'todo'),/data-id="p"/);
 assert.doesNotMatch(vistaConfiguracion(d,r,'mensual',2030,1),/data-id="p"/);
 fila.importe_real=50;fila.numero_movimientos=1;
 r=resumenMes(d,mes,mes);
 assert.match(vistaPresupuesto(r,'todo'),/data-id="p"/);
 assert.match(vistaPresupuesto(r,'todo'),/Fuera de vigencia/);
 assert.match(vistaConfiguracion(d,r,'mensual',2030,1),/data-id="p"/);
});
