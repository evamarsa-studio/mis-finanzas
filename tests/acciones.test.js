import test from 'node:test';
import assert from 'node:assert/strict';
import {filasRegistro,prepararLote,partidasReasignables,prepararReasignacion,disponibleReasignar,importeCentimos,mesEditable,registroDisponible} from '../src/modulos/acciones/calculos.js';
import {contenidoLote} from '../src/modulos/acciones/lote.js';
import {contenidoRedistribuir} from '../src/modulos/acciones/redistribuir.js';
const mes='2027-01-01',ahora='2027-01-15';
const r={mes,ejercicio:{anio:2027,fecha_inicio:mes,estado:'activo'},cerrado:false,partidas:[
 {id_partida:'al',partida:'Alimentación',grupo:'Variables',tipo:'gasto',previsto:15000,real:5000,restante:10000,activa_maestro:true,activa_ejercicio:true,orden:1,cantidad:1},
 {id_partida:'de',partida:'Deuda',grupo:'Deuda',tipo:'gasto',previsto:0,real:0,restante:0,activa_maestro:true,activa_ejercicio:true,orden:2,cantidad:0},
 {id_partida:'lu',partida:'Luz',grupo:'Fijos',tipo:'gasto',previsto:4500,real:4000,restante:0,activa_maestro:true,activa_ejercicio:true,orden:3,cantidad:1},
 {id_partida:'nom',partida:'Nómina',grupo:'Ingresos',tipo:'ingreso',previsto:250060,real:0,restante:250060,activa_maestro:true,activa_ejercicio:true,orden:3,cantidad:0},
 {id_partida:'no',partida:'Inactiva',grupo:'Fijos',tipo:'gasto',previsto:20000,real:0,restante:20000,activa_maestro:true,activa_ejercicio:true,vigente:false,orden:4}
]};
const datos={presupuesto_mensual:r.partidas.map(p=>({mes,id_partida:p.id_partida}))};
const cuentas=[{id:'p',nombre:'Cuenta de pagos',tipo:'pagos',activa:true,fecha_apertura:mes},{id:'a',nombre:'Cuenta de ahorro',tipo:'ahorro',activa:true,fecha_apertura:mes}];
test('mover presupuesto conserva la suma de ambas partidas, incluso con destino en cero',()=>{
 const c=prepararReasignacion(r,datos,'al','de','100');
 assert.equal(c.origenFinal,5000);assert.equal(c.destinoFinal,10000);
 assert.equal(c.origenFinal+c.destinoFinal,15000);
 assert.deepEqual(c.rpc,{p_mes:mes,p_origen:'al',p_destino:'de',p_importe:100,p_previsto_origen:150,p_previsto_destino:0});
 assert.equal(r.partidas[0].previsto,15000);assert.equal(r.partidas[0].real,5000);
});
test('mover presupuesto permite liberar presupuesto no utilizado de un recibo ya abonado',()=>{
 assert.equal(disponibleReasignar(r.partidas[2]),500);
 const c=prepararReasignacion(r,datos,'lu','de','5');
 assert.equal(c.origenFinal,4000);assert.equal(c.destinoFinal,500);
});
test('mover presupuesto impide bajar de lo pagado, partidas de ingreso, origen igual y fuera de vigencia',()=>{
 for(const [o,d,v] of [['al','de','100.01'],['al','nom','10'],['al','al','10'],['de','al','1'],['no','al','1'],['al','no','1']]){
  assert.throws(()=>prepararReasignacion(r,datos,o,d,v));
 }
 assert.throws(()=>prepararReasignacion({...r,cerrado:true},datos,'al','de','10'));
 assert.throws(()=>prepararReasignacion({...r,ejercicio:{...r.ejercicio,estado:'cerrado'}},datos,'al','de','10'));
});
test('registro de varios pagos y cobros conserva cuenta, fecha, tipo y real independiente',()=>{
 const lote=prepararLote(r,cuentas,[{id:'m1',partida:'al',cuenta:'p',fecha:'2027-01-10',importe:'20.25'},{id:'m2',partida:'nom',cuenta:'a',fecha:'2027-01-15',importe:'150'}],ahora);
 assert.deepEqual(lote,[{id:'m1',fecha:'2027-01-10',tipo:'gasto',id_cuenta:'p',id_partida:'al',importe:20.25},{id:'m2',fecha:'2027-01-15',tipo:'ingreso',id_cuenta:'a',id_partida:'nom',importe:150}]);
 assert.equal(r.partidas[0].real,5000);
});
test('registro masivo rechaza movimientos duplicados, fecha futura, partida no vigente y cuenta inválida',()=>{
 const m={id:'m1',partida:'al',cuenta:'p',fecha:'2027-01-10',importe:'20.25'};
 for(const seleccion of [[],[m,m],[{...m,fecha:'2027-01-16'}],[{...m,partida:'no'}],[{...m,cuenta:'x'}],[{...m,importe:'0'}]]){
  assert.throws(()=>prepararLote(r,cuentas,seleccion,ahora));
 }
 assert.throws(()=>prepararLote({...r,cerrado:true},cuentas,[m],ahora));
});
test('el mes futuro permite redistribuir, pero no registrar movimientos reales',()=>{
 const futuro={...r,mes:'2027-02-01'};
 assert.ok(mesEditable(futuro));assert.equal(registroDisponible(futuro,ahora),false);
});
test('se validan céntimos exactos y no se permiten importes negativos, NaN o más de dos decimales',()=>{
 assert.equal(importeCentimos('0,05'),5);
 for(const x of ['','-1','1.001','NaN','Infinity','0','1e3','10000000000'])assert.throws(()=>importeCentimos(x));
});
test('el formulario masivo ofrece pendiente sugerido, no marca partidas automáticamente y admite cuenta y fecha por fila',()=>{
 const html=contenidoLote(r,cuentas,ahora);
 assert.match(html,/name="importe_al"[^>]+value="100" disabled/);
 assert.match(html,/name="cuenta_al"/);assert.match(html,/name="fecha_al"/);
 assert.doesNotMatch(html,/checked/);assert.doesNotMatch(html,/Inactiva/);
 const mov=contenidoRedistribuir(partidasReasignables(r,datos));
 assert.match(mov,/value="de"/);assert.doesNotMatch(mov,/value="nom"/);assert.match(mov,/Todo disponible/);
});
