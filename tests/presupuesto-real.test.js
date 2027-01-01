import test from 'node:test';
import assert from 'node:assert/strict';
import {prepararReal,datosReal,editorReal,cerrarEdicionGuardada} from '../src/modulos/presupuesto/real.js';
import {vistaPresupuesto,totalesCuadroMando} from '../src/modulos/presupuesto/vista.js';
import {grupoVisual,moverPartida,cambiosOrden,guardarOrden,cambiosOrdenCarpetas,rangosCarpetas,claveOrdenCarpeta,ordenarSecciones} from '../src/modulos/presupuesto/orden.js';
import {euro,signed} from '../src/utilidades/formato.js';
import {totalCarpeta} from '../src/modulos/presupuesto/carpetas.js';
import {totalesTraspaso,filaTraspasos} from '../src/modulos/presupuesto/traspasos.js';
import {bloquesPresupuesto} from '../src/modulos/configuracion/vista.js';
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
 const e=prepararReal(r,{...p,grupo:'Extraordinarios',previsto:0,restante:0,pendiente_previsto:0},cuentas,null,fechaActual);
 assert.equal(e.cuenta,'a');assert.equal(e.importe,'');
});
test('monedas: registra el pago rápidamente, con importe sugerido y sin editar el previsto',()=>{
 const html=vistaPresupuesto(r,'pendientes',{idPartida:'luz',modo:'monedas'},cuentas);
 assert.match(html,/data-real-form/);assert.match(html,/Guardar real/);
 assert.match(html,/name="importe"[^>]+value="80"/);
 assert.doesNotMatch(html,/data-previsto-form/);
 assert.match(html,/class="budget-icon coin-btn"/);
 assert.match(html,/class="budget-icon pencil-btn"/);
 assert.match(html,/Configurar presupuesto/);
 assert.doesNotMatch(html,/Ver movimientos registrados/);
});
test('lápiz: permite guardar previsto y real de forma independiente',()=>{
 const html=vistaPresupuesto(r,'todo',{idPartida:'luz',modo:'lapiz'},cuentas);
 assert.match(html,/data-previsto-form/);
 assert.match(html,/Guardar previsto/);
 assert.match(html,/data-real-form/);
 assert.match(html,/Guardar real/);
 assert.equal(prepararReal(r,p,cuentas,null,fechaActual,'lapiz').importe,'');
});
test('pendientes: un recibo liquidado ya no aparece aunque se acabe de guardar',()=>{
 const pp={...p,restante:0,real:7400,cantidad:1};
 assert.doesNotMatch(vistaPresupuesto({...r,partidas:[pp]},'pendientes',null,cuentas,'luz'),/data-id="luz"/);
 assert.match(vistaPresupuesto({...r,partidas:[pp]},'todo',null,cuentas,'luz'),/data-id="luz"/);
});
test('registro rápido: incluye Disfrute y Variables con ambos iconos, no recibos ni extraordinarios infrecuentes',()=>{
 const partidas=[p,{...p,id_partida:'ocio',grupo:'Disfrute'},{...p,id_partida:'comida',grupo:'Variables'},{...p,id_partida:'extra',grupo:'Extraordinarios'}];
 const html=vistaPresupuesto({...r,partidas},'rapido',null,cuentas);
 assert.match(html,/data-id="ocio"/);assert.match(html,/data-id="comida"/);
 assert.doesNotMatch(html,/data-id="luz"|data-id="extra"/);
 assert.equal((html.match(/class="budget-icon coin-btn"/g)||[]).length,2);
 assert.equal((html.match(/class="budget-icon pencil-btn"/g)||[]).length,2);
});
test('configuración: los ingresos y los gastos se separan incluso si están intercalados',()=>{
 const html=bloquesPresupuesto([{tipo:'gasto',nombre:'Gasto test'},{tipo:'ingreso',nombre:'Ingreso test'}],p=>p.nombre);
 assert.ok(html.indexOf('Ingresos')<html.indexOf('Ingreso test'));
 assert.ok(html.indexOf('Ingreso test')<html.indexOf('Gastos'));
 assert.ok(html.indexOf('Gastos')<html.indexOf('Gasto test'));
});

test('el botón + crea un importe nuevo incluso para un recibo previamente pagado',()=>{
 const mov={id:'recibo',tipo:'gasto',id_partida:'luz',id_cuenta:'p',fecha:'2020-01-07',importe:75,descripcion:'Recibo'};
 const rr={...r,movimientos:[mov]};
 assert.equal(prepararReal(rr,p,cuentas,null,fechaActual,'nuevo').importe,'');
 assert.equal(datosReal(rr,p,cuentas,null,{importe:10,cuenta:'p',fecha:fechaActual},fechaActual,'nuevo').id,null);
 assert.equal(datosReal(rr,p,cuentas,null,{importe:76,cuenta:'p',fecha:mov.fecha},fechaActual,'editar').id,'recibo');
});

test('monedas añade un pago, lápiz corrige uno existente sin duplicarlo',()=>{
 const mov={id:'recibo',tipo:'gasto',id_partida:'luz',id_cuenta:'p',fecha:'2020-01-07',importe:80};
 const rr={...r,movimientos:[mov]},pp={...p,pendiente_previsto:0,restante:0,real:8000,cantidad:1};
 assert.equal(prepararReal(rr,pp,cuentas,null,fechaActual,'monedas').importe,'');
 assert.equal(datosReal(rr,pp,cuentas,null,{importe:10,cuenta:'p',fecha:fechaActual},fechaActual,'monedas').id,null);
 assert.equal(prepararReal(rr,pp,cuentas,null,fechaActual,'lapiz').importe,80);
 assert.equal(datosReal(rr,pp,cuentas,null,{importe:76,cuenta:'p',fecha:mov.fecha},fechaActual,'lapiz').id,'recibo');
});

test('presupuesto: orden visual con ingresos juntos, gastos fijos, disfrute, deuda y extraordinarios',()=>{
 const make=(partida,tipo,grupo)=>({...p,id_partida:partida,partida,tipo,grupo});
 const partidas=[make('Alquiler','gasto','Fijos'),make('Vaper','gasto','Variables'),make('Supermercado','gasto','Variables'),make('Gasolina','gasto','Variables'),make('Ocio','gasto','Disfrute'),make('Visa','gasto','Deuda'),make('Otros gastos','gasto','Variables'),make('Nómina','ingreso','Ingresos'),make('Paga extra','ingreso','Ingresos para ahorro'),make('Bonus','ingreso','Ingresos para ahorro'),make('Otros ingresos','ingreso','Ingresos'),make('Veterinario','gasto','Extraordinarios')];
 const html=vistaPresupuesto({...r,partidas},'todo',null,cuentas);
 const tarjetas=[...html.matchAll(/<h3 class="group-title">([^<]+)<\/h3>(.*?)<\/article>/g)];
 assert.deepEqual(tarjetas.map(t=>t[1]),['Ingresos','Deuda','Gastos fijos','Disfrute','Gastos extraordinarios','Ahorro del mes']);
 for(const nombre of ['Nómina','Paga extra','Bonus','Otros ingresos','Traspaso entre cuentas'])assert.ok(tarjetas[0][2].includes(nombre));
 for(const nombre of ['Alquiler','Supermercado','Gasolina'])assert.ok(tarjetas[2][2].includes(nombre));
 for(const nombre of ['Vaper','Otros gastos','Veterinario'])assert.ok(tarjetas[4][2].includes(nombre));
 assert.equal((html.match(/class="budget-icon coin-btn"/g)||[]).length,partidas.length+2);
});

test('arriba del presupuesto: ingresos y gastos previstos, reales y pendientes',()=>{
 const html=vistaPresupuesto({...r,ingresosPrevistos:527203,ingresosReales:250060,ingresosPendientes:277143,gastosPrevistos:150000,gastosReales:120000,gastosPendientes:30000},'todo',null,cuentas);
 assert.match(html,/presupuesto-resumen resumen-ingresos/);assert.match(html,/presupuesto-resumen resumen-gastos/);
 for(const v of [527203,250060,277143,-150000,-120000,-30000])assert.ok(html.includes(euro(v)));
 assert.match(html,/Pend. de cobro/);assert.match(html,/Pend. de pago/);
});
test('ordenar: las flechas solo aparecen en modo ordenación, con límites y guardado',()=>{
 const partidas=[{...p,id_partida:'luz',partida:'Luz'},{...p,id_partida:'agua',partida:'Agua'}];
 const rr={...r,partidas};
 const normal=vistaPresupuesto(rr,'todo',null,cuentas);
 assert.match(normal,/data-action="ordenar-grupo"/);
 assert.doesNotMatch(normal,/data-action="mover-partida"/);
 const ordenado=vistaPresupuesto(rr,'todo',null,cuentas,null,{grupo:'Gastos fijos',ids:['agua','luz']});
 assert.ok(ordenado.indexOf('aria-label="Subir Agua"')<ordenado.indexOf('aria-label="Subir Luz"'));
 assert.match(ordenado,/data-direccion="-1" data-id="agua" disabled/);
 assert.match(ordenado,/data-direccion="1" data-id="luz" disabled/);
 assert.match(ordenado,/data-action="guardar-orden"/);
 assert.doesNotMatch(ordenado,/data-action="real-partida"/);
});
test('reordenar guarda en las partidas maestras y conserva espacios de filas ocultas',async()=>{
 const maestro=[{id:'a',orden:10},{id:'oculta',orden:20},{id:'b',orden:30},{id:'c',orden:40}];
 assert.deepEqual(moverPartida(['a','b','c'],'b',-1),['b','a','c']);
 assert.deepEqual(moverPartida(['a','b','c'],'a',-1),['a','b','c']);
 const cambios=cambiosOrden(maestro,['a','b','c'],['b','a','c']);
 assert.deepEqual(cambios,[{id:'b',orden:10,anterior:30},{id:'a',orden:30,anterior:10}]);
 const escritos=[];await guardarOrden(cambios,async(id,orden)=>escritos.push([id,orden]));
 assert.deepEqual(escritos,[['b',10],['a',30]]);
 assert.deepEqual(cambiosOrden(maestro,['a','b'],['a','b']),[]);
 assert.throws(()=>cambiosOrden(maestro,['a','b'],['a','c']));
 assert.equal(grupoVisual({nombre:'Gasolina',grupo:'Variables',tipo:'gasto'}),'Gastos fijos');
});
test('si falla el guardado se intenta restaurar el orden de las partidas escritas',async()=>{
 const cambios=[{id:'b',orden:10,anterior:30},{id:'a',orden:30,anterior:10}],escritos=[];
 await assert.rejects(guardarOrden(cambios,async(id,orden)=>{escritos.push([id,orden]);if(id==='a')throw new Error('red');}),/reintentar/);
 assert.deepEqual(escritos,[['b',10],['a',30],['b',30]]);
});

test('resultado previsto depende solo de ingresos y gastos presupuestados y tiene color por signo',()=>{
 const base={...r,futuro:true,ingresosPrevistos:250060,gastosPrevistos:270060,ingresosReales:0,gastosReales:0,ingresosPendientes:250060,gastosPendientes:270060,saldoPagos:900000};
 const html=vistaPresupuesto(base,'todo',null,cuentas);
 assert.match(html,/presupuesto-resultado total-destacado total-negativo/);
 assert.ok(html.includes('Estimado al cierre</span><strong class="negative">'+euro(-20000)));
 assert.match(html,/aria-label="Resultado estimado del mes"/);
 const positivo=vistaPresupuesto({...base,gastosPrevistos:150060},'todo',null,cuentas);
 assert.match(positivo,/presupuesto-resultado total-destacado total-positivo/);
 assert.ok(positivo.includes('Estimado al cierre</span><strong class="positive">'+euro(100000)));
 const cero=vistaPresupuesto({...base,gastosPrevistos:250060},'todo',null,cuentas);
 assert.match(cero,/presupuesto-resultado total-destacado total-neutro/);
 assert.ok(cero.includes('Estimado al cierre</span><strong class="">'+euro(0)));
});

test('pendientes: incluye cobros, gastos parciales y el objetivo de ahorro sin convertirlo en recibo',()=>{
 const partidas=[p,{...p,id_partida:'nom',partida:'Nómina',tipo:'ingreso',grupo:'Ingresos'},
 {...p,id_partida:'oc',partida:'Restaurantes',grupo:'Disfrute',real:2000,restante:6000,cantidad:1},
 {...p,id_partida:'pagado',restante:0,cantidad:1},{...p,id_partida:'cero',previsto:0,restante:0}];
 const rr={...r,partidas,objetivoAhorroMes:30000,aportado:0};
 const html=vistaPresupuesto(rr,'pendientes',null,cuentas);
 for(const id of ['luz','nom','oc'])assert.ok(html.includes('data-id="'+id+'"'));
 assert.doesNotMatch(html,/data-id="pagado"|data-id="cero"/);
 assert.match(html,/Ahorro del mes<\/h3>/);assert.match(html,/Pendiente/);assert.doesNotMatch(html,/Por aportar/);
 assert.doesNotMatch(vistaPresupuesto({...rr,aportado:30000},'pendientes'),/Aportación al ahorro<\/span>/);
 assert.doesNotMatch(vistaPresupuesto({...rr,cerrado:true},'pendientes'),/Aportación al ahorro<\/span>|data-id="nom"/);
 assert.equal(rr.gastosPendientes,8000);
});
test('registro rápido ordena disfrute antes de fijos y extraordinarios; permite exceder el presupuesto',()=>{
 const make=(id,nombre,grupo)=>({...p,id_partida:id,partida:nombre,grupo,restante:0,real:8000,cantidad:1});
 const partidas=[make('vaper','Vaper','Variables'),make('gas','Gasolina','Variables'),make('super','Supermercado','Variables'),make('rest','Restaurantes/Ocio','Disfrute'),make('cap','Caprichos y compras','Disfrute'),make('otros','Otros gastos','Variables'),make('vet','Veterinario Lucy','Extraordinarios'),p];
 const html=vistaPresupuesto({...r,partidas},'rapido',null,cuentas);
 assert.deepEqual([...html.matchAll(/<h3 class="group-title">([^<]+)<\/h3>/g)].map(t=>t[1]),['Disfrute','Gastos fijos','Gastos extraordinarios']);
 for(const id of ['rest','cap','gas','super','vaper','otros'])assert.ok(html.includes('data-id="'+id+'"'));
 assert.doesNotMatch(html,/data-id="vet"|data-id="luz"/);
 assert.match(html,/data-modo="monedas" data-id="super"/);
});
test('buscador por nombre sin tildes y grupo, incluyendo filas calculadas',()=>{
 const partidas=[p,{...p,id_partida:'nom',partida:'Nómina neta',tipo:'ingreso',grupo:'Ingresos'},{...p,id_partida:'super',partida:'Supermercado',grupo:'Variables'}];
 const rr={...r,partidas,objetivoAhorroMes:30000};
 const buscar=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'nomina','Ingresos');
 assert.match(buscar,/data-id="nom"/);assert.doesNotMatch(buscar,/data-id="luz"|data-id="super"|Traspaso entre cuentas<\/span>/);
 const gastos=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'','gastos');
 assert.match(gastos,/data-id="super"/);assert.doesNotMatch(gastos,/data-id="nom"|Aportación al ahorro<\/span>/);
 const ahorro=vistaPresupuesto(rr,'pendientes',null,cuentas,null,null,'ahorro','Ahorro del mes');
 assert.match(ahorro,/Aportación al ahorro<\/span>/);assert.doesNotMatch(ahorro,/data-id="luz"|data-id="nom"/);
 const traspaso=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'traspaso','Ingresos');
 assert.match(traspaso,/Traspaso entre cuentas<\/span>/);
});

test('resultado: las tres cifras principales son los totales estimados, sin mezclar el plan inicial',()=>{
 const rr={...r,ingresosPrevistos:260000,gastosPrevistos:318000,gastosReales:173000,gastosPendientes:145000,entradasRegistradas:320000,salidasRegistradas:173000,entradasTotales:320000,salidasTotales:318000};
 const html=vistaPresupuesto(rr,'todo',null,cuentas);
 const resultado=html.split('<h3>Resultado</h3>')[1].split('</article>')[0];
 assert.ok(html.includes('Total del mes</span><strong class="positive">'+euro(320000)));
 assert.ok(html.includes('Total del mes</span><strong class="negative">'+euro(-318000)));
 assert.ok(resultado.includes('Estimado al cierre</span><strong class="positive">'+euro(2000)));
 assert.ok(resultado.includes('Previsto inicial</span><strong class="negative">'+euro(-58000)));
 assert.doesNotMatch(resultado,/Real<\/span>|Pendiente/);
 assert.ok(html.includes('Previsto inicial</span><strong class="positive">'+euro(260000)));
 assert.ok(html.includes('Previsto inicial</span><strong class="negative">'+euro(-318000)));
 assert.deepEqual(totalesCuadroMando({...rr,salidasTotales:348000,salidasAhorroPagos:30000}),{ingresos:320000,gastos:318000,resultado:-28000,otrasSalidas:30000});
 const ahorro=vistaPresupuesto({...rr,salidasTotales:348000,salidasAhorroPagos:30000},'todo',null,cuentas);
 assert.ok(ahorro.includes('Ahorro aportado</span><strong class="negative">'+euro(-30000)));
});

test('el selector de mes y las tres tarjetas comparten una cabecera exclusiva de presupuesto',()=>{
 const selector='<div class="monthbar"><select id="selector-mes"><option>Enero 2030</option></select></div>';
 const html=vistaPresupuesto(r,'todo',null,cuentas,null,null,'','todos',selector);
 const cabecera=html.split('<section class="presupuesto-cabecera"')[1].split('</section>')[0];
 assert.ok(cabecera.includes(selector));
 for(const titulo of ['Ingresos','Gastos','Resultado'])assert.ok(cabecera.includes('<h3>'+titulo+'</h3>'));
 assert.doesNotMatch(cabecera,/Presupuesto del mes/);
 assert.equal((html.match(/id="selector-mes"/g)||[]).length,1);
});

test('extraordinario a cero permite editar el previsto y registrar el real por separado',()=>{
 const pp={...p,id_partida:'vet',partida:'Veterinario Lucy',grupo:'Extraordinarios',previsto:0,restante:0,pendiente_previsto:0};
 const rr={...r,partidas:[pp]};
 const html=vistaPresupuesto(rr,'todo',{idPartida:'vet',modo:'lapiz'},cuentas);
 assert.match(html,/data-previsto-form data-id="vet"/);
 assert.match(html,/name="importe" value="0"/);assert.match(html,/Guardar previsto/);assert.match(html,/Guardar real/);
 assert.doesNotMatch(html,/Extraordinarios sin presupuesto/);
 const futuro=vistaPresupuesto({...rr,mes:'2099-06-01',futuro:true},'todo',{idPartida:'vet',modo:'lapiz'},cuentas);
 assert.match(futuro,/data-previsto-form data-id="vet"/);assert.doesNotMatch(futuro,/data-real-form/);
 const ajustado={...pp,previsto:15000,restante:15000,pendiente_previsto:150};
 assert.equal(prepararReal(rr,ajustado,cuentas,null,fechaActual,'monedas').importe,150);
});

test('subgrupos: el mismo nombre filtra gastos habituales y extraordinarios sin mezclar partidas',()=>{
 const partidas=[
  {...p,id_partida:'luz',partida:'Luz',subtipo:'Vivienda'},
  {...p,id_partida:'seguro',partida:'Seguro coche',subtipo:'Vehículo',previsto:2500,restante:2500},
  {...p,id_partida:'gasolina',partida:'Gasolina',grupo:'Variables',subtipo:'Vehículo',previsto:5000,restante:3000,cantidad:1,real:2000},
  {...p,id_partida:'mantenimiento',partida:'Mantenimiento coche',grupo:'Extraordinarios',subtipo:'Vehiculo',previsto:15000,restante:15000},
  {...p,id_partida:'vet',partida:'Veterinario Lucy',grupo:'Extraordinarios',subtipo:'Lucy',previsto:0,restante:0}
 ];
 const rr={...r,partidas,objetivoAhorroMes:30000};
 const html=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'','todos','','sub:vehiculo');
 assert.equal((html.match(/<option value="sub:vehiculo"/g)||[]).length,1);
 for(const id of ['seguro','gasolina','mantenimiento'])assert.match(html,new RegExp('data-modo="monedas" data-id="'+id+'"'));
 assert.doesNotMatch(html,/data-id="luz"|data-id="vet"|Aportación al ahorro<\/span>/);
 assert.match(html,/class="carpeta-subtitulo">Vehículo<\/span>/);
 assert.ok(html.includes('<small>Previsto</small><b>'+euro(7500)));
 assert.ok(html.includes('<small>Previsto</small><b>'+euro(15000)));
 const pendientes=vistaPresupuesto(rr,'pendientes',null,cuentas,null,null,'','Gastos fijos','','sub:vehiculo');
 assert.match(pendientes,/data-id="gasolina"/);assert.match(pendientes,/data-id="seguro"/);
 assert.doesNotMatch(pendientes,/data-id="mantenimiento"/);assert.ok(pendientes.includes('<small>Pendiente</small><b>'+euro(5500)));
 const rapido=vistaPresupuesto(rr,'rapido',null,cuentas,null,null,'','todos','','sub:vehiculo');
 assert.match(rapido,/data-id="gasolina"/);assert.doesNotMatch(rapido,/data-id="seguro"|data-id="mantenimiento"/);
 const busqueda=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'mantenimiento','todos','','sub:vehiculo');
 assert.match(busqueda,/data-id="mantenimiento"/);assert.doesNotMatch(busqueda,/data-id="gasolina"/);
 const cabecera=h=>h.split('<section class="presupuesto-cabecera"')[1].split('</section>')[0];
 assert.equal(cabecera(html),cabecera(vistaPresupuesto(rr,'todo',null,cuentas)));
});

test('carpetas plegadas mantienen sus totales; un editor abre sus carpetas sin duplicar partidas',()=>{
 const rr={...r,partidas:[{...p,subtipo:'Vivienda'},{...p,id_partida:'agua',partida:'Agua',subtipo:'Vivienda'}]};
 const abiertas=new Set();
 const html=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'','todos','','todos',abiertas);
 assert.match(html,/class="carpeta-grupo" data-carpeta="presupuesto:\[&quot;Gastos fijos&quot;\]" >/);
 assert.match(html,/class="carpeta-subgrupo" data-carpeta="presupuesto:\[&quot;Gastos fijos&quot;,&quot;sub:vivienda&quot;\]" >/);
 assert.ok(html.includes(euro(16000)));
 assert.match(html,/data-action="alternar-carpetas-presupuesto"/);
 assert.equal((html.match(/data-modo="monedas" data-id="luz"/g)||[]).length,1);
 const edit=vistaPresupuesto(rr,'todo',{modo:'lapiz',idPartida:'luz'},cuentas,null,null,'','todos','','todos',abiertas);
 assert.match(edit,/class="carpeta-grupo" data-carpeta="presupuesto:\[&quot;Gastos fijos&quot;\]" open>/);
 assert.match(edit,/class="carpeta-subgrupo" data-carpeta="presupuesto:\[&quot;Gastos fijos&quot;,&quot;sub:vivienda&quot;\]" open>/);
 assert.match(edit,/data-previsto-form data-id="luz"/);
});

test('ingresos: habituales y destinados al ahorro conservan sus carpetas dentro de una única tarjeta',()=>{
 const rr={...r,partidas:[{...p,id_partida:'nom',tipo:'ingreso',grupo:'Ingresos',partida:'Nómina',subtipo:'Trabajo'},{...p,id_partida:'extra',tipo:'ingreso',grupo:'Ingresos para ahorro',partida:'Paga extra',subtipo:'Trabajo'}]};
 const html=vistaPresupuesto(rr,'todo',null,cuentas);
 assert.equal((html.match(/<h3 class="group-title">Ingresos<\/h3>/g)||[]).length,1);
 assert.match(html,/carpeta-subtitulo">Ingresos habituales · Trabajo/);
 assert.match(html,/carpeta-subtitulo">Ingresos destinados al ahorro · Trabajo/);
 const soloAhorro=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'','Ingresos','','sub:ingresos destinados al ahorro');
 assert.match(soloAhorro,/data-id="extra"/);assert.doesNotMatch(soloAhorro,/data-id="nom"|Traspaso entre cuentas<\/span>/);
});

test('ordenación de carpetas: conserva cabeceras y orden interno y permite ordenar cada nivel',()=>{
 const grupo='Gastos fijos',partidas=[
  {...p,id_partida:'luz',partida:'Luz',subtipo:'Vivienda',orden:10},
  {...p,id_partida:'movil',partida:'Móvil',subtipo:'Telecomunicaciones',orden:20},
  {...p,id_partida:'agua',partida:'Agua',subtipo:'Vivienda',orden:30},
  {...p,id_partida:'netflix',partida:'Netflix',subtipo:'Telecomunicaciones',orden:40}
 ],rr={...r,partidas};
 const html=vistaPresupuesto(rr,'todo',null,cuentas);
 assert.match(html,/data-action="ordenar-carpetas" data-grupo="Gastos fijos"/);
 assert.equal((html.match(/data-action="ordenar-grupo"/g)||[]).length,2);
 // Todos los controles de ordenación son descendientes del contenido, no de las cabeceras.
 for(const m of html.matchAll(/<summary[^>]*>[\s\S]*?<\/summary>/g))assert.doesNotMatch(m[0],/Ordenar|ordenar-grupo|ordenar-carpetas/);
 const plegadas=new Set();
 const plegado=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'','todos','','todos',plegadas);
 assert.equal(plegado.match(/<summary class="carpeta-cabecera">.*?<\/summary>/)[0],html.match(/<summary class="carpeta-cabecera">.*?<\/summary>/)[0]);
 const ordenar=vistaPresupuesto(rr,'todo',null,cuentas,null,{modo:'carpetas',grupo,ids:['sub:telecomunicaciones','sub:vivienda']});
 assert.ok(ordenar.indexOf('carpeta-subtitulo">Telecomunicaciones')<ordenar.indexOf('carpeta-subtitulo">Vivienda'));
 assert.ok(ordenar.indexOf('data-id="luz"')<ordenar.indexOf('data-id="agua"'));
 assert.equal((ordenar.match(/data-action="mover-carpeta"/g)||[]).length,4);
 assert.doesNotMatch(ordenar,/data-action="mover-partida"/);
 const interior=vistaPresupuesto(rr,'todo',null,cuentas,null,{modo:'partidas',grupo,subgrupo:'sub:vivienda',ids:['agua','luz']});
 assert.ok(interior.indexOf('carpeta-subtitulo">Vivienda')<interior.indexOf('carpeta-subtitulo">Telecomunicaciones'));
 assert.ok(interior.indexOf('aria-label="Subir Agua"')<interior.indexOf('aria-label="Subir Luz"'));
 assert.equal((interior.match(/data-action="mover-partida"/g)||[]).length,4);
 assert.match(interior,/data-modo="monedas" data-id="movil"/);
});
test('orden de carpetas guardado en el maestro incluye partidas ocultas y se mantiene con filtros',()=>{
 const maestras=[
  {id:'a',tipo:'gasto',grupo:'Fijos',subtipo:'Vivienda',orden:10},
  {id:'b',tipo:'gasto',grupo:'Fijos',subtipo:'Telecomunicaciones',orden:20},
  {id:'c',tipo:'gasto',grupo:'Fijos',subtipo:'Vivienda',orden:30},
  {id:'d',tipo:'gasto',grupo:'Fijos',subtipo:'Salud',orden:40},
  {id:'e',tipo:'gasto',grupo:'Fijos',subtipo:'Telecomunicaciones',orden:50},
 ];
 const cambios=cambiosOrdenCarpetas(maestras,['sub:vivienda','sub:telecomunicaciones'],['sub:telecomunicaciones','sub:vivienda']);
 const mapa=new Map(cambios.map(c=>[c.id,c.orden])),ordenadas=maestras.map(p=>({...p,orden:mapa.get(p.id)??p.orden})).sort((a,b)=>a.orden-b.orden);
 assert.deepEqual(ordenadas.map(p=>p.id),['b','e','a','c','d']);
 const rangos=rangosCarpetas(ordenadas);
 const seleccion=ordenadas.filter(p=>['e','a','d'].includes(p.id)).map(p=>({...p,ordenCarpeta:rangos.get(claveOrdenCarpeta(p))}));
 assert.deepEqual(ordenarSecciones(seleccion).map(([k])=>k),['sub:telecomunicaciones','sub:vivienda','sub:salud']);
 const interior=cambiosOrden(ordenadas.filter(p=>p.subtipo==='Vivienda'),['a','c'],['c','a']);
 assert.deepEqual(interior.map(p=>p.id),['c','a']);
 assert.deepEqual(cambiosOrdenCarpetas(maestras,['sub:vivienda','sub:telecomunicaciones'],['sub:vivienda','sub:telecomunicaciones']),[]);
});

test('totales de las carpetas: suma previsto, real, pendiente y desviaciones informadas, sin contar como ahorro un impago',()=>{
 const partidas=[
  {...p,subtipo:'Vivienda',previsto:8000,real:10000,restante:0,desviacionCent:-2000,cantidad:1},
  {...p,id_partida:'agua',partida:'Agua',subtipo:'Vivienda',previsto:3000,real:0,restante:3000,desviacionCent:3000,cantidad:0},
  {...p,id_partida:'coche',partida:'Seguro coche',subtipo:'Vehículo',previsto:2500,real:2000,restante:0,desviacionCent:500,cantidad:1}
 ];
 assert.deepEqual(totalCarpeta(partidas),{previsto:13500,real:12000,restante:3000,desviacion:-1500});
 assert.deepEqual(totalCarpeta([partidas[1]]),{previsto:3000,real:0,restante:3000,desviacion:null});
 assert.deepEqual(totalCarpeta(partidas.map(p=>({...p,restante:0})),true),{previsto:13500,real:12000,restante:0,desviacion:1500});
 const rr={...r,partidas},abiertas=new Set();
 const html=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'','todos','','todos',abiertas);
 const principal=[...html.matchAll(/<summary class="carpeta-cabecera">[\s\S]*?<\/summary>/g)].map(m=>m[0]).find(s=>s.includes(">Gastos fijos</h3>"));
 for(const [etiqueta,valor] of [['Previsto',13500],['Real',12000],['Pendiente',3000]])assert.ok(principal.includes('<small>'+etiqueta+'</small><b>'+euro(valor)));
 assert.ok(principal.includes('<small>Desv.</small><b class="negative">'+signed(-1500)));
 const vivienda=html.match(/<summary>[^]*?<span class="carpeta-subtitulo">Vivienda<\/span>[^]*?<\/summary>/)[0];
 assert.ok(vivienda.includes('<small>Previsto</small><b>'+euro(11000)));
 assert.ok(vivienda.includes('<small>Real</small><b>'+euro(10000)));
 assert.ok(vivienda.includes('<small>Pendiente</small><b>'+euro(3000)));
});
test('totales de las carpetas de ingresos y ahorro incluyen sus traspasos una sola vez',()=>{
 const nom={...p,tipo:'ingreso',grupo:'Ingresos',id_partida:'nom',partida:'Nómina',previsto:250000,real:250000,restante:0,cantidad:1,desviacionCent:0};
 const rr={...r,partidas:[nom],traspasoEntradaPrevisto:60000,traspasosEntradaTotal:50000,traspasoEntradaPendiente:10000,objetivoAhorroMes:30000,aportado:10000};
 const html=vistaPresupuesto(rr,'todo',null,cuentas);
 const cabeceras=[...html.matchAll(/<summary class="carpeta-cabecera">[\s\S]*?<\/summary>/g)].map(m=>m[0]);
 const ingresos=cabeceras.find(x=>x.includes('>Ingresos</h3>')),ahorro=cabeceras.find(x=>x.includes('>Ahorro del mes</h3>'));
 assert.ok(ingresos.includes('<small>Previsto</small><b>'+euro(310000)));
 assert.ok(ingresos.includes('<small>Real</small><b>'+euro(300000)));
 assert.ok(ingresos.includes('<small>Desv.</small><b class="negative">'+signed(-10000)));
 assert.ok(ingresos.includes('<small>Pendiente</small><b>'+euro(10000)));
 assert.ok(ahorro.includes('<small>Previsto</small><b>'+euro(30000)));
 assert.ok(ahorro.includes('<small>Real</small><b>'+euro(10000)));
 assert.ok(ahorro.includes('<small>Pendiente</small><b>'+euro(20000)));
});

test('ahorro del mes: misma visualización que el presupuesto, desviación solo con real o mes cerrado',()=>{
 const rr={...r,objetivoAhorroMes:30000,aportado:0,retirado:60000};
 assert.deepEqual(totalesTraspaso(rr,'ahorro'),{previsto:30000,real:0,restante:30000,desviacion:null});
 const fila=filaTraspasos(rr,'ahorro');
 assert.match(fila,/<small>Desv\.<\/small><b class="">—<\/b>/);
 assert.ok(fila.includes('<small>Pendiente</small><b>'+euro(30000)));
 assert.doesNotMatch(fila,/Por aportar/);
 const html=vistaPresupuesto(rr,'todo',null,cuentas);
 const cabecera=[...html.matchAll(/<summary class="carpeta-cabecera">[\s\S]*?<\/summary>/g)].map(m=>m[0]).find(s=>s.includes('>Ahorro del mes</h3>'));
 assert.match(cabecera,/<small>Desv\.<\/small><b class="">—<\/b>/);
 assert.ok(cabecera.includes('<small>Pendiente</small><b>'+euro(30000)));
 assert.deepEqual(totalesTraspaso({...rr,aportado:15000},'ahorro'),{previsto:30000,real:15000,restante:15000,desviacion:-15000});
 assert.deepEqual(totalesTraspaso({...rr,aportado:35000},'ahorro'),{previsto:30000,real:35000,restante:0,desviacion:5000});
 assert.deepEqual(totalesTraspaso({...rr,cerrado:true},'ahorro'),{previsto:30000,real:0,restante:0,desviacion:-30000});
 // La lógica de entradas entre cuentas no cambia.
 assert.equal(totalesTraspaso({...rr,traspasoEntradaPrevisto:60000},'entrada').desviacion,-60000);
});

test('las tres pestañas comienzan plegadas, y la deuda conserva partidas activas con cero',()=>{
 const rr={...r,partidas:[{...p,subtipo:'Vivienda'},{...p,id_partida:'visa',partida:'Visa',grupo:'Deuda'},{...p,id_partida:'kalarna',partida:'Kalarna',grupo:'Deuda',previsto:0,real:0,restante:0,desviacionCent:0},{...p,id_partida:'super',partida:'Supermercado',grupo:'Variables',subtipo:'Alimentación'}]};
 for(const filtro of ['todo','pendientes','rapido']){
  const html=vistaPresupuesto(rr,filtro,null,cuentas);
  assert.match(html,/Desplegar todo/);
  assert.doesNotMatch(html,/<details class="carpeta-(?:grupo|subgrupo)" [^>]* open>/);
 }
 const todas=vistaPresupuesto(rr,'todo',null,cuentas,null,null,'','todos','','todos',new Set(['presupuesto:["Deuda"]']));
 assert.match(todas,/<details class="carpeta-grupo" data-carpeta="presupuesto:\[&quot;Deuda&quot;\]" open>/);
 assert.match(todas,/<div class="partidas-directas">[\s\S]*?Kalarna/);
 assert.match(todas,/data-modo="lapiz" data-id="kalarna"/);
 const pendientes=vistaPresupuesto(rr,'pendientes');
 assert.doesNotMatch(pendientes,/data-id="kalarna"/);
});
test('formulario de partida permite presupuesto cero, meses exactos y conserva los ajustes manuales',async()=>{
 const {leerPresupuestoBase}=await import('../src/componentes/formularios.js');
 const f=new FormData();f.set('base_importe','0');f.set('base_activa','on');f.set('base_desde','1');f.set('base_mantener','on');
 assert.deepEqual(leerPresupuestoBase(f,2027),{p_ejercicio:2027,p_importe_previsto:0,p_meses:[],p_activa:true,p_desde_mes:1,p_sobrescribir_manuales:false});
 f.set('base_importe','25,50');f.append('base_meses','2');f.append('base_meses','5');
 assert.deepEqual(leerPresupuestoBase(f,2027),{p_ejercicio:2027,p_importe_previsto:25.5,p_meses:[2,5],p_activa:true,p_desde_mes:1,p_sobrescribir_manuales:false});
});

test('las fechas del maestro son opcionales para el histórico y no admiten un fin anterior al inicio',async()=>{
 const {leerVigencia}=await import('../src/componentes/formularios.js');
 const f=new FormData();
 assert.deepEqual(leerVigencia(f),{fecha_inicio:null,fecha_fin:null});
 f.set('fecha_inicio','2027-07-01');f.set('fecha_fin','2027-06-30');
 assert.throws(()=>leerVigencia(f),/anterior/);
 f.set('fecha_fin','2028-12-31');assert.deepEqual(leerVigencia(f),{fecha_inicio:'2027-07-01',fecha_fin:'2028-12-31'});
});

test('guardar previsto cierra solo el editor correspondiente al mismo mes y pantalla',()=>{
 const edicion={idPartida:'luz',modo:'lapiz'},estado={pantalla:'presupuesto',mes,edicionReal:edicion};
 assert.equal(cerrarEdicionGuardada(estado,mes,edicion),true);
 assert.equal(estado.edicionReal,null);
 const otro={direccionTraspaso:'ahorro',modo:'lapiz'};
 estado.edicionReal=otro;
 assert.equal(cerrarEdicionGuardada(estado,mes,edicion),false);
 assert.equal(estado.edicionReal,otro);
 assert.equal(cerrarEdicionGuardada(estado,'2020-02-01',otro),false);
 estado.pantalla='inicio';
 assert.equal(cerrarEdicionGuardada(estado,mes,otro),false);
 estado.pantalla='presupuesto';
 assert.equal(cerrarEdicionGuardada(estado,mes,otro),true);
});
