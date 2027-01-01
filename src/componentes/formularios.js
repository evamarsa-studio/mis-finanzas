import {esc,cent,euro,today,monthOf,shiftMonth,monthName} from '../utilidades/formato.js';
import {insert,update,remove,api,rpc} from '../servicios/api.js';
import {importeSugerido,resumenMes} from '../utilidades/finanzas.js';
const dlg=()=>document.getElementById('dialog');
const opt=(v,n,sel)=>'<option value="'+esc(v)+'" '+(String(v)===String(sel)?'selected':'')+'>'+esc(n)+'</option>';
const entrada=(nombre,label,valor='',extra='')=>'<label>'+label+'<input name="'+nombre+'" value="'+esc(valor)+'" '+extra+'></label>';
const seleccion=(nombre,label,opciones,sel)=>'<label>'+label+'<select name="'+nombre+'">'+opciones.map(([v,n])=>opt(v,n,sel)).join('')+'</select></label>';
const check=(nombre,label,on)=>'<label class="checkline"><input type="checkbox" name="'+nombre+'" '+(on?'checked':'')+'> '+label+'</label>';
const money=(nombre,label,v)=>entrada(nombre,label,v,'type="number" min="0" step="0.01" inputmode="decimal" required');
let contexto;
export function configurarFormularios(ctx){contexto=ctx;}
function formulario(titulo,contenido,guardar,{texto='Guardar',borrar,alAbrir}={}){
 const dialog=dlg();
 dialog.innerHTML='<form class="dialog-form"><div class="row"><h2>'+esc(titulo)+'</h2><button class="text" type="button" data-cancel aria-label="Cerrar">✕</button></div>'+contenido+'<p class="form-error" aria-live="polite"></p><div class="form-actions"><button class="secondary" type="button" data-cancel>Cancelar</button>'+(borrar?'<button class="danger" type="button" data-delete>Eliminar</button>':'')+'<button class="primary" type="submit">'+esc(texto)+'</button></div></form>';
 const form=dialog.querySelector('form'),error=form.querySelector('.form-error'),boton=form.querySelector('[type=submit]');
 form.querySelectorAll('[data-cancel]').forEach(x=>x.onclick=()=>dialog.close());
 if(borrar)form.querySelector('[data-delete]').onclick=async()=>{if(!confirm('¿Eliminar este movimiento?'))return;try{await borrar();dialog.close();await contexto.actualizar('Movimiento eliminado');}catch(e){error.textContent=e.message;}};
 form.addEventListener('submit',async e=>{e.preventDefault();error.textContent='';boton.disabled=true;const original=boton.textContent;boton.textContent='Guardando…';
  try{const resultado=await guardar(new FormData(form),form);dialog.close();await contexto.actualizar(resultado||'Guardado correctamente');}
  catch(e){error.textContent=e.message||String(e);boton.disabled=false;boton.textContent=original;}
 });
 if(!dialog.open)dialog.showModal();
 if(alAbrir)alAbrir(form);
}
function monto(v){const n=Number(String(v).replace(',','.'));if(v===''||!Number.isFinite(n)||n<0)throw new Error('Introduce un importe válido.');return Math.round(n*100)/100;}
function fechaParaMes(mes){return mes===monthOf(today())?today():mes>monthOf(today())?today():mes;}
export function movimiento(idPartida,idMovimiento,direccionTraspaso=null){
 const {datos,mes}=contexto.estado, v=datos.movimientos.find(x=>x.id===idMovimiento),p=datos.partidas.find(x=>x.id===idPartida);
 const tipo=v?.tipo||p?.tipo||(direccionTraspaso?'traspaso':'gasto'),cuentas=datos.cuentas.filter(c=>c.activa||c.id===v?.id_cuenta||c.id===v?.id_cuenta_destino);
 if(!cuentas.length)throw new Error('Crea primero una cuenta.');
 const pagos=cuentas.find(c=>c.tipo==='pagos'),ahorro=cuentas.find(c=>c.tipo==='ahorro')||cuentas.find(c=>c.tipo!=='pagos');
 const opcionesCuenta=lista=>lista.map(c=>[c.id,c.nombre+' '+(c.identificador||'')]);
 const opcCuentas=opcionesCuenta(cuentas);
 const origenes=direccionTraspaso==='entrada'?cuentas.filter(c=>c.tipo!=='pagos'):direccionTraspaso==='ahorro'?cuentas.filter(c=>c.tipo!=='ahorro'):cuentas;
 const destinos=direccionTraspaso==='entrada'?cuentas.filter(c=>c.tipo==='pagos'):direccionTraspaso==='ahorro'?cuentas.filter(c=>c.tipo==='ahorro'):cuentas;
 if(direccionTraspaso&&(!origenes.length||!destinos.length))throw new Error('Necesitas una cuenta de origen y otra de destino.');
 const previsto=datos.vista_control_mensual.find(x=>x.mes===mes&&x.id_partida===idPartida);
 const resumenTraspaso=direccionTraspaso?resumenMes(datos,mes):null;
 const sugerenciaTraspaso=resumenTraspaso?(direccionTraspaso==='ahorro'?Math.max(0,resumenTraspaso.objetivoAhorroMes-resumenTraspaso.aportado):resumenTraspaso.traspasoEntradaPendiente)/100:0;
 const importeInicial=v?.importe??(resumenTraspaso?sugerenciaTraspaso||'':importeSugerido(previsto));
 const contenido=(direccionTraspaso?'<input type="hidden" name="tipo" value="traspaso">':seleccion('tipo','Tipo de movimiento',[['gasto','Gasto'],['ingreso','Ingreso'],['traspaso','Traspaso entre cuentas']],tipo))+money('importe','Importe (€)',importeInicial)+(previsto&&!v?'<p class="muted">Previsto este mes: '+euro(cent(previsto.importe_previsto))+' · Pendiente: '+euro(cent(previsto.pendiente_previsto))+'. Puedes cambiar el importe.</p>':'')+
 '<div id="campos-tipo"></div>'+entrada('fecha','Fecha',v?.fecha||fechaParaMes(mes),'type="date" max="'+today()+'" required')+entrada('descripcion','Descripción (opcional)',v?.descripcion||'','maxlength="500" placeholder="Ej. Compra semanal"')+
 '<p class="muted">Un traspaso es solo el registro de una transferencia ya realizada en tu banco, no realiza pagos desde la app.</p>';
 formulario(direccionTraspaso?(v?'Editar traspaso':'Registrar traspaso'):(v?'Editar movimiento':'Nuevo movimiento'),contenido,async(fd)=>{
 const tipo=fd.get('tipo'),origen=fd.get('id_cuenta'),destino=tipo==='traspaso'?fd.get('id_cuenta_destino'):null,partida=tipo==='traspaso'?null:fd.get('id_partida'),importe=monto(fd.get('importe'));
 if(tipo==='traspaso'&&(!destino||destino===origen||importe<=0||!origenes.some(c=>c.id===origen)||!destinos.some(c=>c.id===destino)))throw new Error('Elige dos cuentas diferentes y un importe positivo.');
 if(tipo!=='traspaso'&&!partida)throw new Error('Selecciona una partida.');
 const payload={tipo,fecha:fd.get('fecha'),id_cuenta:origen,id_cuenta_destino:destino,id_partida:partida,importe,descripcion:String(fd.get('descripcion')||'')};
 if(direccionTraspaso&&monthOf(payload.fecha)!==mes)throw new Error('Elige una fecha del mes seleccionado.');
 const guardado=v?await update('movimientos',v.id,payload):await insert('movimientos',payload);
 if(!Array.isArray(guardado)||!guardado.length)throw new Error('No se ha guardado el movimiento.');
 contexto.estado.mes=monthOf(payload.fecha);return 'Movimiento guardado';
 },{borrar:v?()=>remove('movimientos',v.id):null,alAbrir:form=>{
 const campos=form.querySelector('#campos-tipo');
 function dibujar(){
 const t=form.elements.tipo.value;
 if(t==='traspaso'){
 campos.innerHTML=seleccion('id_cuenta','Cuenta de origen',opcionesCuenta(origenes),v?.id_cuenta||(direccionTraspaso==='entrada'?ahorro?.id:pagos?.id))+seleccion('id_cuenta_destino','Cuenta de destino',opcionesCuenta(destinos),v?.id_cuenta_destino||(direccionTraspaso==='entrada'?pagos?.id:ahorro?.id));
 }else{
 const opciones=datos.partidas.filter(p=>p.tipo===t&&(p.activa||p.id===v?.id_partida)).sort((a,b)=>a.orden-b.orden).map(p=>[p.id,p.nombre]);
 campos.innerHTML=seleccion('id_partida','Partida',opciones,v?.id_partida||idPartida)+seleccion('id_cuenta','Cuenta',opcCuentas,v?.id_cuenta||pagos?.id);
 }
 }
 form.elements.tipo.addEventListener('change',dibujar);dibujar();
 }});
}
export function presupuestoMensual(id,mesElegido){
 const {datos}=contexto.estado,mes=mesElegido||contexto.estado.mes;const p=datos.partidas.find(x=>x.id===id),fila=datos.presupuesto_mensual.find(x=>x.id_partida===id&&x.mes===mes),anio=Number(mes.slice(0,4)),m=Number(mes.slice(5,7));
 if(!p)throw new Error('No se encontró la partida.');
 formulario('Presupuesto · '+p.nombre,money('importe','Importe previsto (€)',fila?.importe_previsto||0)+check('restaurar','Restaurar el importe del presupuesto base',false),async fd=>{
 if(fd.has('restaurar'))await rpc('restaurar_presupuesto_mensual',{p_ejercicio:anio,p_mes:m,p_id_partida:id});
 else await rpc('ajustar_presupuesto_mensual',{p_ejercicio:anio,p_mes:m,p_id_partida:id,p_importe_previsto:monto(fd.get('importe'))});
 return 'Presupuesto mensual actualizado';
 });
}
export function previsionTraspaso(mes,direccion){
 const {datos}=contexto.estado,r=resumenMes(datos,mes);
 if(r.cerrado||r.ejercicio?.estado==='cerrado')throw new Error('Reabre el mes antes de cambiarlo.');
 if(!['ahorro','entrada'].includes(direccion))throw new Error('Tipo de traspaso no válido.');
 const ahorro=direccion==='ahorro',importe=ahorro?r.objetivoAhorroMes:r.traspasoEntradaPrevisto;
 const habitual=ahorro?r.objetivoAhorroBase:0;
 formulario((ahorro?'Aportación al ahorro':'Traspaso entre cuentas')+' · '+monthName(mes),
 money('importe','Importe previsto (€)',importe/100)+check('restaurar','Restaurar previsión habitual ('+euro(habitual)+')',false)+'<p class="muted">Solo cambia el importe previsto de este mes. No registra ningún movimiento real.</p>',
 async fd=>{await rpc('ajustar_presupuesto_traspaso_mensual',{p_mes:mes,p_tipo:direccion,p_importe_previsto:fd.has('restaurar')?null:monto(fd.get('importe'))});return 'Presupuesto mensual actualizado';});
}
export function objetivoAhorro(anio){
 const e=contexto.estado.datos.ejercicios.find(x=>x.anio===Number(anio));
 if(!e||e.estado==='cerrado')throw new Error('Ejercicio no disponible para modificar.');
 formulario('Objetivo habitual de ahorro · '+anio,money('objetivo','Importe mensual (€)',e.objetivo_traspaso_mensual)+'<p class="muted">Se aplica a los meses sin ajuste manual. Los importes mensuales ajustados se conservan.</p>',
 async fd=>{const guardado=await api('ejercicios',{method:'PATCH',query:'anio=eq.'+e.anio,body:{objetivo_traspaso_mensual:monto(fd.get('objetivo'))},prefer:'return=representation'});if(!guardado?.length)throw new Error('No se guardó el objetivo.');return 'Objetivo habitual actualizado';});
}
export function presupuestoBase(id){
 const {datos,ejercicioConfig}=contexto.estado,anio=ejercicioConfig||Number(contexto.estado.mes.slice(0,4)),mes=anio===Number(today().slice(0,4))?monthOf(today()):anio+'-01-01',p=datos.partidas.find(x=>x.id===id),b=datos.presupuesto_base.find(x=>x.ejercicio===anio&&x.id_partida===id);
 if(!p)throw new Error('No se encontró la partida.');
 const nombres=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
 const opciones=nombres.map((x,i)=>[i+1,x]);
 formulario('Presupuesto base · '+p.nombre,money('importe','Importe por cargo (€)',b?.importe_previsto||0)+check('activa','Partida activa en '+anio,b?.activa??true)+
 '<label>Frecuencia</label><div class="subtabs frecuencia"><button type="button" data-schedule="mensual">Mensual</button><button type="button" data-schedule="trimestral">Trimestral</button><button type="button" data-schedule="semestral">Semestral</button><button type="button" data-schedule="anual">Anual</button></div><div class="months">'+nombres.map((n,i)=>'<label><input type="checkbox" name="meses" value="'+(i+1)+'" '+(b?.meses?.includes(i+1)?'checked':'')+'> '+n.slice(0,3)+'</label>').join('')+'</div>'+
 seleccion('desde','Aplicar cambios desde',opciones,Number(mes.slice(5,7)))+check('mantener','Conservar los ajustes manuales',true)+'<p class="muted">Los meses cerrados permanecen intactos. Marca los meses exactos de cobro.</p>',
 async fd=>{await rpc('guardar_presupuesto_base',{p_ejercicio:anio,p_id_partida:id,p_importe_previsto:monto(fd.get('importe')),p_meses:fd.getAll('meses').map(Number),p_activa:fd.has('activa'),p_desde_mes:Number(fd.get('desde')),p_sobrescribir_manuales:!fd.has('mantener')});return 'Presupuesto base actualizado';},
 {alAbrir:form=>form.querySelectorAll('[data-schedule]').forEach(btn=>btn.onclick=()=>{const frecuencias={mensual:[1,2,3,4,5,6,7,8,9,10,11,12],trimestral:[1,4,7,10],semestral:[1,7],anual:[1]};form.querySelectorAll('[name=meses]').forEach(c=>c.checked=frecuencias[btn.dataset.schedule].includes(Number(c.value)));})});
}
export function cuenta(id){
 const c=contexto.estado.datos.cuentas.find(x=>x.id===id);
 formulario(c?'Editar cuenta':'Nueva cuenta',entrada('nombre','Nombre de la cuenta',c?.nombre||'','maxlength="80" required')+entrada('identificador','Identificador (ej. *1234)',c?.identificador||'','placeholder="*1234" maxlength="5"')+
 seleccion('tipo','Tipo de cuenta',[['pagos','Pagos'],['ahorro','Ahorro'],['otra','Otra']],c?.tipo||'pagos')+
 entrada('fecha_apertura','Fecha del saldo inicial',c?.fecha_apertura||today(),'type="date" required')+
 entrada('saldo_inicial','Saldo inicial (€)',c?.saldo_inicial||0,'type="number" step="0.01" required')+check('activa','Cuenta activa',c?.activa??true)+'<p class="muted">El saldo inicial es el saldo de apertura de tu contabilidad, no el saldo actual. Modificarlo cambia el histórico.</p>',
 async fd=>{const identificador=String(fd.get('identificador')||'').trim();if(identificador&&!/^\*[0-9]{4}$/.test(identificador))throw new Error('Indica únicamente los cuatro últimos dígitos, con asterisco.');const payload={nombre:String(fd.get('nombre')).trim(),identificador:identificador||null,tipo:fd.get('tipo'),fecha_apertura:fd.get('fecha_apertura'),saldo_inicial:Number(fd.get('saldo_inicial')),activa:fd.has('activa')};
 if(c&&(c.fecha_apertura!==payload.fecha_apertura||Number(c.saldo_inicial)!==payload.saldo_inicial)&&!confirm('Este cambio modifica todos los saldos históricos de la cuenta. ¿Continuar?'))throw new Error('Cambio de saldo inicial cancelado.');
 if(c)await update('cuentas',id,payload);else await insert('cuentas',payload);return 'Cuenta guardada';});
}
export function partida(id){
 const {datos}=contexto.estado,p=datos.partidas.find(x=>x.id===id),grupos=[...new Set([...datos.partidas.map(x=>x.grupo),'Ingresos para ahorro'])],orden=Math.max(0,...datos.partidas.map(x=>x.orden))+10;
 formulario(p?'Editar partida':'Nueva partida',entrada('nombre','Nombre',p?.nombre||'','maxlength="100" required')+
 seleccion('tipo','Tipo',[['gasto','Gasto'],['ingreso','Ingreso']],p?.tipo||'gasto')+
 '<label>Grupo<input name="grupo" list="grupos" value="'+esc(p?.grupo||'Variables')+'" required maxlength="80"><datalist id="grupos">'+grupos.map(g=>'<option value="'+esc(g)+'"></option>').join('')+'</datalist></label>'+
 check('es_recibo_fijo','Recibo o ingreso único por mes',p?.es_recibo_fijo??false)+entrada('orden','Orden de presentación',p?.orden??orden,'type="number" step="1" required')+check('activa','Partida activa en el maestro',p?.activa??true)+'<p class="muted">Los gastos de varios tiques se acumulan. La activación por año se configura en Presupuesto base. El grupo Ingresos para ahorro identifica el destino previsto, sin descontar ningún importe hasta registrar el movimiento real.</p>',
 async fd=>{const payload={nombre:String(fd.get('nombre')).trim(),tipo:fd.get('tipo'),grupo:String(fd.get('grupo')).trim(),es_recibo_fijo:fd.has('es_recibo_fijo'),orden:Number(fd.get('orden')),activa:fd.has('activa')};if(p)await update('partidas',id,payload);else await insert('partidas',payload);return 'Partida guardada';});
}
export function ejercicio(anio){
 const e=contexto.estado.datos.ejercicios.find(e=>e.anio===Number(anio));
 if(!e)throw new Error('Ejercicio no encontrado');
 formulario('Ejercicio '+e.anio,money('objetivo','Objetivo mensual de ahorro (€)',e.objetivo_traspaso_mensual)+seleccion('estado','Estado',[['activo','Activo'],['futuro','Futuro'],['cerrado','Cerrado']],e.estado),async fd=>{
 await api('ejercicios',{method:'PATCH',query:'anio=eq.'+e.anio,body:{objetivo_traspaso_mensual:monto(fd.get('objetivo')),estado:fd.get('estado'),saldo_minimo_pagos:0},prefer:'return=representation'});return 'Ejercicio actualizado';});
}
export function nuevoEjercicio(){
 const {datos,mes}=contexto.estado,anio=Math.max(...datos.ejercicios.map(e=>e.anio))+1;
 formulario('Crear ejercicio',entrada('anio','Año',anio,'type="number" min="2000" max="2200" required')+seleccion('origen','Duplicar presupuesto de',[['','Empezar vacío'],...datos.ejercicios.map(e=>[e.anio,String(e.anio)])],Number(mes.slice(0,4)))+'<p class="muted">Se copia el presupuesto base y los parámetros del ejercicio. Los movimientos reales y los ajustes manuales no se copian.</p>',
 async fd=>{const a=Number(fd.get('anio')),origen=fd.get('origen');await rpc('crear_ejercicio',{p_anio:a,p_copiar_desde:origen?Number(origen):null});contexto.estado.mes=a+'-01-01';return 'Ejercicio creado';});
}
export function cierre(r,reabrir){
 const anio=Number(r.mes.slice(0,4)),m=Number(r.mes.slice(5,7));
 formulario(reabrir?'Reabrir '+monthName(r.mes):'Cerrar '+monthName(r.mes),reabrir?'<p>Podrás volver a modificar sus movimientos y su presupuesto.</p>':'<div class="row"><span>Gastos pendientes previstos</span><strong>'+euro(r.gastosPendientes)+'</strong></div><div class="row"><span>Ingresos pendientes previstos</span><strong>'+euro(r.ingresosPendientes)+'</strong></div><div class="row"><span>Saldo de pagos</span><strong>'+euro(r.saldoPagos)+'</strong></div><div class="row"><span>Saldo de ahorro</span><strong>'+euro(r.saldoAhorro)+'</strong></div><p class="muted">Comprueba los movimientos reales antes de cerrar. Los datos quedarán protegidos hasta que reabras el mes.</p>'+check('confirmar','He revisado los movimientos y los saldos',false),async fd=>{
 if(!reabrir&&!fd.has('confirmar'))throw new Error('Confirma que has revisado el mes.');
 await rpc(reabrir?'reabrir_mes':'cerrar_mes',{p_ejercicio:anio,p_mes:m});return reabrir?'Mes reabierto':'Mes cerrado';
 },{texto:reabrir?'Reabrir mes':'Cerrar mes'});
}
