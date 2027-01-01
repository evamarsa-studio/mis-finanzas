import test from 'node:test';
import assert from 'node:assert/strict';
import {prepararReal,datosReal,editorReal} from '../src/modulos/presupuesto/real.js';
import {vistaPresupuesto} from '../src/modulos/presupuesto/vista.js';
const mes='2020-01-01',fechaActual='2020-01-20',cuentas=[{id:'p',tipo:'pagos',nombre:'Cuenta normal',activa:true},{id:'a',tipo:'ahorro',nombre:'Ahorro',activa:true}];
const p={id_partida:'luz',partida:'Luz',tipo:'gasto',grupo:'Fijos',es_recibo_fijo:true,importe_previsto:80,pendiente_previsto:80,previsto:8000,real:0,restante:8000,cantidad:0,activa_maestro:true,activa_ejercicio:true,desviacionCent:8000};
const r={mes,cerrado:false,movimientos:[],partidas:[p],gastosPrevistos:8000,gastosPendientes:8000};
test('recibo pendiente: propone el presupuesto y registra solamente el importe pagado',()=>{
 const e=prepararReal(r,p,cuentas,null,fechaActual);assert.equal(e.importe,80);assert.equal(e.cuenta,'p');
 const x=datosReal(r,p,cuentas,null,{importe:'73,52',cuenta:'p',fecha:fechaActual},fechaActual);
 assert.equal(x.id,null);assert.deepEqual(x.body,{tipo:'gasto',fecha:fechaActual,id_cuenta:'p',id_cuenta_destino:null,id_partida:'luz',importe:73.52,descripcion:''});assert.equal(p.importe_previsto,80);
});
test('recibo registrado: corregir el real conserva su id, cuenta, fecha y descripción',()=>{
 const v={id:'recibo',tipo:'gasto',id_partida:'luz',id_cuenta:'p',fecha:'2020-01-07',importe:75,descripcion:'Recibo'};
 const rr={...r,movimientos:[v]};
 const e=prepararReal(rr,p,cuentas,null,fechaActual);
 assert.equal(e.importe,75);assert.equal(e.fecha,v.fecha);
 const x=datosReal(rr,p,cuentas,null,{importe:79,cuenta:'p',fecha:e.fecha},fechaActual);
 assert.equal(x.id,'recibo');assert.equal(x.body.importe,79);assert.equal(x.body.descripcion,'Recibo');
});
test('varios tiques: se añade un nuevo importe o se corrige el tique elegido',()=>{
 const v={id:'tique',tipo:'gasto',id_partida:'luz',id_cuenta:'p',fecha:'2020-01-07',importe:20};
 const pp={...p,es_recibo_fijo:false,pendiente_previsto:60},rr={...r,movimientos:[v]};
 assert.equal(prepararReal(rr,pp,cuentas,null,fechaActual).importe,20);
 assert.equal(datosReal(rr,pp,cuentas,null,{importe:15,cuenta:'p',fecha:fechaActual},fechaActual).id,'tique');
 assert.equal(prepararReal(rr,pp,cuentas,null,fechaActual,'nuevo').importe,'');
 assert.equal(datosReal(rr,pp,cuentas,null,{importe:15,cuenta:'p',fecha:fechaActual},fechaActual,'nuevo').id,null);
 assert.equal(datosReal(rr,pp,cuentas,'tique',{importe:22,cuenta:'p',fecha:v.fecha},fechaActual).id,'tique');
});
test('cerrados, fechas ajenas al mes y cuentas inválidas se rechazan',()=>{
 assert.throws(()=>prepararReal({...r,cerrado:true},p,cuentas,null,fechaActual));
 assert.throws(()=>prepararReal({...r,mes:'2020-02-01'},p,cuentas,null,fechaActual));
 assert.throws(()=>datosReal(r,p,cuentas,null,{importe:20,cuenta:'p',fecha:'2020-02-01'},fechaActual));
 assert.throws(()=>datosReal(r,p,cuentas,null,{importe:20,cuenta:'no',fecha:fechaActual},fechaActual));
 assert.throws(()=>datosReal(r,p,cuentas,null,{importe:'',cuenta:'p',fecha:fechaActual},fechaActual));
});
test('extraordinarios proponen cuenta de ahorro sin importe presupuestado',()=>{
 const e=prepararReal(r,{...p,grupo:'Extraordinarios'},cuentas,null,fechaActual);
 assert.equal(e.cuenta,'a');assert.equal(e.importe,'');
});
test('pendientes: editor real en la fila, sin edición de presupuesto; el real guardado permanece visible',()=>{
 const html=vistaPresupuesto(r,'pendientes',{idPartida:'luz'},cuentas);
 assert.match(html,/data-real-form/);assert.match(html,/Guardar real/);assert.doesNotMatch(html,/data-action="editar-mes"/);
 assert.match(html,/name="importe"[^>]+value="80"/);
 const pp={...p,restante:0,real:7400,cantidad:1};
 assert.match(vistaPresupuesto({...r,partidas:[pp]},'pendientes',null,cuentas,'luz'),/Real guardado/);
 assert.doesNotMatch(vistaPresupuesto(r,'todo',null,cuentas),/data-action="editar-mes"/);
 assert.match(vistaPresupuesto(r,'todo',null,cuentas),/Configurar presupuesto/);
 assert.doesNotMatch(vistaPresupuesto(r,'todo',null,cuentas),/data-nuevo="1"/);
 assert.match(vistaPresupuesto({...r,partidas:[pp]},'todo',null,cuentas),/data-nuevo="1"/);
});

test('el botón + crea un importe nuevo incluso para un recibo previamente pagado',()=>{
 const mov={id:'recibo',tipo:'gasto',id_partida:'luz',id_cuenta:'p',fecha:'2020-01-07',importe:75,descripcion:'Recibo'};
 const rr={...r,movimientos:[mov]};
 assert.equal(prepararReal(rr,p,cuentas,null,fechaActual,'nuevo').importe,'');
 assert.equal(datosReal(rr,p,cuentas,null,{importe:10,cuenta:'p',fecha:fechaActual},fechaActual,'nuevo').id,null);
 assert.equal(datosReal(rr,p,cuentas,null,{importe:76,cuenta:'p',fecha:mov.fecha},fechaActual,'editar').id,'recibo');
});
