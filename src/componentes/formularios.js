import {esc,cent,euro,today,monthOf,shiftMonth,monthName} from '../utilidades/formato.js';
import {insert,update,remove,api,rpc} from '../servicios/api.js';
import {importeSugerido,resumenMes} from '../utilidades/finanzas.js';
import {nombreGrupo,vigentePartidaEjercicio,vigentePartidaMes} from '../utilidades/clasificacion.js';
const dlg=()=>document.getElementById('dialog');
const opt=(v,n,sel)=>'<option value="'+esc(v)+'" '+(String(v)===String(sel)?'selected':'')+'>'+esc(n)+'</option>';
const entrada=(nombre,label,valor='',extra='')=>'<label>'+label+'<input name="'+nombre+'" value="'+esc(valor)+'" '+extra+'></label>';
const seleccion=(nombre,label,opciones,sel)=>'<label>'+label+'<select name="'+nombre+'">'+opciones.map(([v,n])=>opt(v,n,sel)).join('')+'</select></label>';
const check=(nombre,label,on)=>'<label class="checkline"><input type="checkbox" name="'+nombre+'" '+(on?'checked':'')+'> '+label+'</label>';
const money=(nombre,label,v)=>entrada(nombre,label,v,'type="number" min="0" step="0.01" inputmode="decimal" required');
let contexto;
export function configurarFormularios(ctx){contexto=ctx;}
export function formulario(titulo,contenido,guardar,{texto='Guardar',borrar,alAbrir}={}){
 const dialog=dlg();
 dialog.innerHTML='<form class="dialog-form"><div class="row"><h2>'+esc(titulo)+'</h2><button class="text" type="button" data-cancel aria-label="Cerrar">✕</button></div>'+contenido+'<p class="form-error" aria-live="polite"></p><div class="form-actions"><button class="secondary" type="button" data-cancel>Cancelar</button>'+(borrar?'<button class="danger" type="button" data-delete>Eliminar</button>':'')+'<button class="primary" type="submit">'+esc(texto)+'</button></div></form>';
 const form=dialog.querySelector('form'),error=form.querySelector('.form-error'),boton=form.querySelector('[type=submit]');
 form.querySelectorAll('[data-cancel]').forEach(x=>x.onclick=()=>{if(boton.dataset.guardando!=='1')dialog.close();});
 dialog.oncancel=e=>{if(boton.disabled&&boton.dataset.guardando==='1')e.preventDefault();};
 if(borrar)form.querySelector('[data-delete]').onclick=async()=>{if(!confirm('¿Eliminar este movimiento?'))return;try{await borrar();dialog.close();await contexto.actualizar('Movimiento eliminado');}catch(e){error.textContent=e.message;}};
 form.addEventListener('submit',async e=>{e.preventDefault();if(boton.disabled)return;error.textContent='';const fd=new FormData(form);boton.disabled=true;boton.dataset.guardando='1';const original=boton.textContent;boton.textContent='Guardando…';
  const controles=[...form.elements].filter(x=>x!==boton&&!x.disabled);for(const x of controles)x.disabled=true;
  try{const resultado=await guardar(fd,form);dialog.close();if(typeof resultado==='function'){resultado();return;}await contexto.actualizar(resultado||'Guardado correctamente');}
  catch(e){error.textContent=e.message||String(e);boton.disabled=false;boton.dataset.guardando='0';boton.textContent=original;for(const x of controles)x.disabled=false;}
 });
 if(!dialog.open)dialog.showModal();
 if(alAbrir)alAbrir(form);
}
function monto(v){const n=Number(String(v).replace(',','.'));if(v===''||!Number.isFinite(n)||n<0)throw new Error('Introduce un importe válido.');return Math.round(n*100)/100;}
function fechaParaMes(mes){return mes===monthOf(today())?today():mes>monthOf(today())?today():mes;}
export function movimiento(idPartida,idMovimiento,direccionTraspaso=null,mesElegido=null){
 const {datos}=contexto.estado,mes=mesElegido||contexto.estado.mes, v=datos.movimientos.find(x=>x.id===idMovimiento),p=datos.partidas.find(x=>x.id===idPartida);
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
 const opciones=datos.partidas.filter(p=>p.tipo===t&&(p.id===v?.id_partida||vigentePartidaMes(datos,p,mes))).sort((a,b)=>a.orden-b.orden).map(p=>[p.id,p.nombre]);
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
const nombresMeses=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
function camposBase(b,anio){
 const desde=anio===Number(today().slice(0,4))?Number(today().slice(5,7)):1;
 return money('base_importe','Importe por cargo (€)',b?.importe_previsto??0)+check('base_activa','Partida activa en '+anio,b?.activa??true)+
 '<label>Meses de aplicación</label><div class="subtabs frecuencia"><button type="button" data-schedule="mensual">Mensual</button><button type="button" data-schedule="bimestral">Bimestral</button><button type="button" data-schedule="trimestral">Trimestral</button><button type="button" data-schedule="semestral">Semestral</button><button type="button" data-schedule="anual">Anual</button></div><div class="months">'+nombresMeses.map((n,i)=>'<label><input type="checkbox" name="base_meses" value="'+(i+1)+'" '+(b?.meses?.includes(i+1)?'checked':'')+'> '+n.slice(0,3)+'</label>').join('')+'</div>'+
 seleccion('base_desde','Aplicar cambios desde',nombresMeses.map((x,i)=>[i+1,x]),desde)+check('base_mantener','Conservar los ajustes manuales',true)+'<p class="muted small">Sin meses marcados, el presupuesto queda a cero. Solo se aplica durante la vigencia del catálogo. Los meses cerrados permanecen intactos.</p>';
}
function prepararFrecuenciaBase(contenedor){
 const frecuencias={mensual:[1,2,3,4,5,6,7,8,9,10,11,12],bimestral:[1,3,5,7,9,11],trimestral:[1,4,7,10],semestral:[1,7],anual:[1]};
 contenedor.querySelectorAll('[data-schedule]').forEach(btn=>btn.onclick=()=>contenedor.querySelectorAll('[name=base_meses]').forEach(c=>c.checked=frecuencias[btn.dataset.schedule].includes(Number(c.value))));
}
export function leerPresupuestoBase(fd,anio){
 return {p_ejercicio:anio,p_importe_previsto:monto(fd.get('base_importe')),p_meses:fd.getAll('base_meses').map(Number),p_activa:fd.has('base_activa'),p_desde_mes:Number(fd.get('base_desde')),p_sobrescribir_manuales:!fd.has('base_mantener')};
}
export function presupuestoBase(id){
 const {datos,ejercicioConfig}=contexto.estado,anio=ejercicioConfig||Number(contexto.estado.mes.slice(0,4)),p=datos.partidas.find(x=>x.id===id),b=datos.presupuesto_base.find(x=>x.ejercicio===anio&&x.id_partida===id);
 if(!p)throw new Error('No se encontró la partida.');
 formulario('Presupuesto base · '+p.nombre,camposBase(b,anio),async fd=>{await rpc('guardar_presupuesto_base',{...leerPresupuestoBase(fd,anio),p_id_partida:id});return 'Presupuesto base actualizado';},{alAbrir:prepararFrecuenciaBase});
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
function camposVigencia(ficha){
 const anio=contexto.estado.ejercicioConfig||Number(contexto.estado.mes.slice(0,4));
 const inicioNuevo=anio===Number(today().slice(0,4))?today():anio+'-01-01';
 return '<div class="partida-base-form"><h3>Vigencia</h3>'+entrada('fecha_inicio','Fecha de inicio',ficha?ficha.fecha_inicio||'':inicioNuevo,'type="date"')+entrada('fecha_fin','Fecha de fin (opcional)',ficha?.fecha_fin||'','type="date"')+'<p class="muted small">Sin fecha de fin, seguirá disponible en futuros ejercicios. No se eliminan movimientos ni meses cerrados.</p></div>';
}
export function leerVigencia(fd){
 const fecha_inicio=String(fd.get('fecha_inicio')||'')||null,fecha_fin=String(fd.get('fecha_fin')||'')||null;
 if(fecha_inicio&&fecha_fin&&fecha_fin<fecha_inicio)throw new Error('La fecha de fin no puede ser anterior a la de inicio.');
 return {fecha_inicio,fecha_fin};
}
export function grupoPartida(tipo,codigo){
 const {datos}=contexto.estado,grupos=datos.grupos_partidas||[];
 if(!['ingreso','gasto'].includes(tipo))throw new Error('Tipo contable no válido.');
 const existente=codigo?grupos.find(g=>g.tipo===tipo&&g.nombre===codigo):null;
 if(codigo&&!existente)throw new Error('El grupo no existe.');
 formulario(existente?'Editar grupo':'Nuevo grupo de '+(tipo==='ingreso'?'ingresos':'gastos'),entrada('nombre','Nombre del grupo',nombreGrupo(existente),'maxlength="80" required')+camposVigencia(existente),
 async fd=>{const nombre=String(fd.get('nombre')||'').trim();
  if(!nombre)throw new Error('Escribe un nombre.');
  if(grupos.some(g=>g.tipo===tipo&&g.nombre!==codigo&&nombreGrupo(g).toLocaleLowerCase('es')===nombre.toLocaleLowerCase('es')))throw new Error('Ese grupo ya existe.');
  // El código original es la clave de las partidas. Cambiar solo el título conserva todas las relaciones.
  if(existente){
   const fechas=leerVigencia(fd);await rpc('actualizar_grupo_partida',{p_tipo:tipo,p_grupo:codigo,p_nombre:nombre,p_inicio:fechas.fecha_inicio,p_fin:fechas.fecha_fin});
   return 'Grupo actualizado';
  }
  const clave=grupos.some(g=>g.tipo===tipo&&g.nombre===nombre)?'grupo-'+crypto.randomUUID():nombre;
  const guardado=await insert('grupos_partidas',{tipo,nombre:clave,nombre_visible:clave===nombre?null:nombre,...leerVigencia(fd)});
  if(!guardado?.length)throw new Error('No se guardó el grupo.');
  return 'Grupo creado';
 });
}
export function subtipoPartida(id,tipo,grupo){
 const {datos}=contexto.estado,s=datos.subtipos_partidas.find(x=>x.id===id);
 tipo=s?.tipo||tipo;grupo=s?.grupo||grupo;
 if(!datos.grupos_partidas.some(g=>g.tipo===tipo&&g.nombre===grupo))throw new Error('El grupo no existe.');
 formulario(s?'Editar subgrupo':'Nuevo subgrupo', '<p class="muted">'+esc(nombreGrupo(datos.grupos_partidas.find(g=>g.tipo===tipo&&g.nombre===grupo)))+' · '+(tipo==='gasto'?'Gastos':'Ingresos')+'</p>'+entrada('nombre','Nombre del subgrupo',s?.nombre||'','maxlength="80" required')+camposVigencia(s)+(s?.activa===false?check('reactivar','Reactivar subgrupo archivado',false):''),
 async fd=>{const nombre=String(fd.get('nombre')||'').trim();
  if(!nombre)throw new Error('Escribe un nombre.');
  if(datos.subtipos_partidas.some(x=>x.id!==id&&x.tipo===tipo&&x.grupo===grupo&&x.nombre.toLocaleLowerCase('es')===nombre.toLocaleLowerCase('es')))throw new Error('Ese subgrupo ya existe.');
  const payload={tipo,grupo,nombre,activa:s?.activa!==false||fd.has('reactivar'),...leerVigencia(fd)};
  const guardado=s?await update('subtipos_partidas',s.id,payload):await insert('subtipos_partidas',payload);
  if(!guardado?.length)throw new Error('No se guardó el subgrupo.');
  return 'Subgrupo guardado';
 });
}
export function partida(id,tipoElegido,grupoElegido,subgrupoElegido){
 const {datos}=contexto.estado,p=datos.partidas.find(x=>x.id===id),grupos=datos.grupos_partidas||[],subtipos=datos.subtipos_partidas||[],orden=Math.max(0,...datos.partidas.map(x=>x.orden))+10;
 if(!grupos.length)throw new Error('Crea primero un grupo en Configuración → Partidas.');
 const tipoInicial=p?.tipo||tipoElegido||'gasto';
 formulario(p?'Editar partida':'Nueva partida · 1 de 2',entrada('nombre','Nombre',p?.nombre||'','maxlength="100" required')+
 seleccion('tipo','Tipo contable',[['gasto','Gasto'],['ingreso','Ingreso']],tipoInicial)+
 '<div id="grupo-partida"></div><div id="subtipo-partida"></div>'+
 check('es_recibo_fijo','Recibo o ingreso único por mes',p?.es_recibo_fijo??false)+entrada('orden','Orden de presentación',p?.orden??orden,'type="number" step="1" required')+camposVigencia(p)+(p?.activa===false?check('reactivar','Reactivar partida archivada',false):''),
 async fd=>{const tipo=String(fd.get('tipo')),grupo=String(fd.get('grupo')||''),id_subtipo=String(fd.get('id_subtipo')||'')||null,nombre=String(fd.get('nombre')||'').trim();
  if(!nombre||!grupos.some(g=>g.tipo===tipo&&g.nombre===grupo))throw new Error('Introduce un nombre y un grupo válido.');
  if(id_subtipo&&!subtipos.some(s=>s.id===id_subtipo&&s.tipo===tipo&&s.grupo===grupo&&(s.activa||s.id===p?.id_subtipo)))throw new Error('Selecciona un subgrupo de ese grupo.');
  const payload={nombre,tipo,grupo,id_subtipo,es_recibo_fijo:fd.has('es_recibo_fijo'),orden:Number(fd.get('orden')),activa:p?.activa!==false||fd.has('reactivar'),...leerVigencia(fd)};
  if(!p){
   const ejercicios=datos.ejercicios.filter(e=>e.estado!=='cerrado'&&vigentePartidaEjercicio(datos,payload,e.anio)).slice().sort((a,b)=>a.anio-b.anio);
   if(!ejercicios.length)throw new Error('No hay un ejercicio abierto dentro de esta vigencia. Crea el ejercicio antes de dar de alta la partida.');
   return ()=>altaPresupuestoBase(payload,ejercicios);
  }
  const guardado=await rpc('guardar_partida_con_base',{p_id:p.id,p_partida:payload,p_base:null});
  if(!guardado)throw new Error('No se guardó la partida.');
  return 'Partida actualizada';
 },{texto:p?'Guardar':'Continuar',alAbrir:form=>{
  const campoGrupo=form.querySelector('#grupo-partida'),campoSubtipo=form.querySelector('#subtipo-partida');
  function dibujarSubtipo(elegido=''){
   const tipo=form.elements.tipo.value,grupo=form.elements.grupo?.value;
   const lista=subtipos.filter(s=>s.tipo===tipo&&s.grupo===grupo&&(s.activa||s.id===p?.id_subtipo)).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
   campoSubtipo.innerHTML=seleccion('id_subtipo','Subgrupo (opcional)',[['','Sin subgrupo'],...lista.map(s=>[s.id,s.nombre+(s.activa?'':' (inactivo)')])],elegido);
  }
  function dibujarGrupo(elegido='',subtipo=''){
   const tipo=form.elements.tipo.value,lista=grupos.filter(g=>g.tipo===tipo).sort((a,b)=>nombreGrupo(a).localeCompare(nombreGrupo(b),'es'));
   campoGrupo.innerHTML=seleccion('grupo','Grupo',lista.length?lista.map(g=>[g.nombre,nombreGrupo(g)]):[['','Crea primero un grupo']],elegido);
   form.elements.grupo.addEventListener('change',()=>dibujarSubtipo());
   dibujarSubtipo(subtipo);
  }
  form.elements.tipo.addEventListener('change',()=>dibujarGrupo());dibujarGrupo(p?.grupo||grupoElegido||'',p?.id_subtipo||subgrupoElegido||'');
 }});
}
function altaPresupuestoBase(payload,ejercicios){
 const anioActual=contexto.estado.ejercicioConfig||Number(contexto.estado.mes.slice(0,4)),anioInicial=ejercicios.some(e=>e.anio===anioActual)?anioActual:ejercicios[0].anio;
 formulario('Presupuesto base · 2 de 2','<strong>'+esc(payload.nombre)+'</strong>'+seleccion('base_ejercicio','Ejercicio',ejercicios.map(e=>[e.anio,String(e.anio)]),anioInicial)+'<div class="partida-base-form" id="campos-base-partida"></div><p class="muted small">Puedes indicar importe cero. Si cancelas, no se creará ni la partida ni su presupuesto.</p>',
 async fd=>{
  const anio=Number(fd.get('base_ejercicio'));
  if(!ejercicios.some(e=>e.anio===anio))throw new Error('Selecciona un ejercicio abierto.');
  const base=leerPresupuestoBase(fd,anio);
  const guardado=await rpc('guardar_partida_con_base',{p_id:null,p_partida:payload,p_base:base});
  if(!guardado)throw new Error('No se guardó la partida.');
  contexto.estado.ejercicioConfig=anio;
  return 'Partida y presupuesto base guardados';
 },{texto:'Crear partida',alAbrir:form=>{
  const contenedor=form.querySelector('#campos-base-partida');
  function dibujar(){contenedor.innerHTML=camposBase(null,Number(form.elements.base_ejercicio.value));prepararFrecuenciaBase(contenedor);}
  form.elements.base_ejercicio.addEventListener('change',dibujar);dibujar();
 }});
}
export function ejercicio(anio){
 const e=contexto.estado.datos.ejercicios.find(e=>e.anio===Number(anio));
 if(!e)throw new Error('Ejercicio no encontrado');
 formulario('Ejercicio '+e.anio,money('objetivo','Objetivo mensual de ahorro (€)',e.objetivo_traspaso_mensual)+seleccion('estado','Estado',[['activo','Activo'],['futuro','Futuro'],['cerrado','Cerrado']],e.estado),async fd=>{
 await api('ejercicios',{method:'PATCH',query:'anio=eq.'+e.anio,body:{objetivo_traspaso_mensual:monto(fd.get('objetivo')),estado:fd.get('estado'),saldo_minimo_pagos:0},prefer:'return=representation'});return 'Ejercicio actualizado';});
}
export function nuevoEjercicio(){
 const {datos,mes}=contexto.estado,anio=Math.max(...datos.ejercicios.map(e=>e.anio))+1;
 formulario('Crear ejercicio',entrada('anio','Año',anio,'type="number" min="2000" max="2200" required')+seleccion('origen','Duplicar presupuesto de',[['','Estructura vigente sin importes'],...datos.ejercicios.map(e=>[e.anio,String(e.anio)])],Number(mes.slice(0,4)))+'<p class="muted">Se copia el presupuesto base del ejercicio elegido y la estructura vigente. Los movimientos reales y ajustes manuales no se copian.</p>',
 async fd=>{const a=Number(fd.get('anio')),origen=fd.get('origen');await rpc('crear_ejercicio',{p_anio:a,p_copiar_desde:origen?Number(origen):null});contexto.estado.mes=a+'-01-01';contexto.estado.ejercicioConfig=a;contexto.estado.mesConfig=1;return 'Ejercicio creado';});
}
export function cierre(r,reabrir){
 const anio=Number(r.mes.slice(0,4)),m=Number(r.mes.slice(5,7));
 formulario(reabrir?'Reabrir '+monthName(r.mes):'Cerrar '+monthName(r.mes),reabrir?'<p>Podrás volver a modificar sus movimientos y su presupuesto.</p>':'<div class="row"><span>Gastos pendientes previstos</span><strong>'+euro(r.gastosPendientes)+'</strong></div><div class="row"><span>Ingresos pendientes previstos</span><strong>'+euro(r.ingresosPendientes)+'</strong></div><div class="row"><span>Saldo de pagos</span><strong>'+euro(r.saldoPagos)+'</strong></div><div class="row"><span>Saldo de ahorro</span><strong>'+euro(r.saldoAhorro)+'</strong></div><p class="muted">Comprueba los movimientos reales antes de cerrar. Los datos quedarán protegidos hasta que reabras el mes.</p>'+check('confirmar','He revisado los movimientos y los saldos',false),async fd=>{
 if(!reabrir&&!fd.has('confirmar'))throw new Error('Confirma que has revisado el mes.');
 await rpc(reabrir?'reabrir_mes':'cerrar_mes',{p_ejercicio:anio,p_mes:m});return reabrir?'Mes reabierto':'Mes cerrado';
 },{texto:reabrir?'Reabrir mes':'Cerrar mes'});
}
