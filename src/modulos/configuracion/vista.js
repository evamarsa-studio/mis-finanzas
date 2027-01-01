import {euro,cent,esc} from '../../utilidades/formato.js';
import {resumenMes} from '../../utilidades/finanzas.js';
import {vistaCatalogo} from './catalogo.js';
// Dos bloques iguales en los presupuestos mensual y base.
export function bloquesPresupuesto(partidas,renderFila){
 return [['ingreso','Ingresos'],['gasto','Gastos']].map(([tipo,titulo])=>{
  const grupo=partidas.filter(p=>p.tipo===tipo);
  return '<h3 class="section presupuesto-tipo">'+titulo+'</h3><article class="card compact">'+(grupo.length?grupo.map(renderFila).join(''):'<div class="empty">Sin partidas</div>')+'</article>';
 }).join('');
}
const meses=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
export function vistaConfiguracion(datos,r,seccion,ejercicioConfig,mesConfig){
 const menu=[['cuentas','Cuentas bancarias','Nombre, identificación y saldo inicial'],['partidas','Partidas','Clasificación, orden y activación'],['catalogo','Grupos y subtipos','Crear y organizar categorías'],['ejercicios','Ejercicios','Crear años y modificar el objetivo'],['base','Presupuesto base','Importes y calendario por ejercicio'],['mensual','Presupuesto mensual','Cambiar los importes previstos de un mes'],['cierres','Cierres mensuales','Revisar, cerrar y reabrir meses']];
 if(!seccion)return '<h2 class="section">Configuración</h2><article class="card compact">'+menu.map(([s,n,t])=>'<button class="setting-tile" data-action="config" data-section="'+s+'"><span>'+n+'<small>'+t+'</small></span><span>›</span></button>').join('')+'</article><button class="secondary wide" data-action="exportar">Exportar movimientos CSV</button><div class="divider"></div><button class="danger wide" data-action="salir">Cerrar sesión</button>';
 const anio=ejercicioConfig||r.ejercicio?.anio;
 const selector='<label class="config-year">Ejercicio<select id="ejercicio-config">'+datos.ejercicios.slice().sort((a,b)=>a.anio-b.anio).map(e=>'<option value="'+e.anio+'" '+(e.anio===anio?'selected':'')+'>'+e.anio+'</option>').join('')+'</select></label>';
 const cab='<div class="row"><button class="text" data-action="config" data-section="">‹ Ajustes</button><strong>'+esc(menu.find(x=>x[0]===seccion)?.[1])+'</strong></div>';
 if(seccion==='cuentas')return cab+datos.cuentas.map(c=>'<article class="card"><div class="row"><div><b>'+esc(c.nombre)+' '+esc(c.identificador||'')+'</b><div class="muted">'+esc(c.tipo)+' · '+(c.activa?'Activa':'Inactiva')+'</div></div><b>'+euro(cent(datos.vista_saldos_cuentas.find(s=>s.id===c.id)?.saldo_actual))+'</b></div><button class="secondary wide" data-action="editar-cuenta" data-id="'+c.id+'">Editar cuenta</button></article>').join('')+'<button class="primary wide" data-action="editar-cuenta">＋ Nueva cuenta</button>';
 if(seccion==='catalogo')return cab+vistaCatalogo(datos);
 if(seccion==='partidas')return cab+'<article class="card compact">'+datos.partidas.slice().sort((a,b)=>a.orden-b.orden).map(p=>'<div class="tx-line"><div><div class="tx-title">'+esc(p.nombre)+'</div><small>'+esc(p.grupo)+(p.id_subtipo?' · '+esc(datos.subtipos_partidas?.find(s=>s.id===p.id_subtipo)?.nombre||''):'')+' · '+esc(p.tipo)+' · '+(p.activa?'Activa':'Inactiva')+'</small></div><button class="text" data-action="editar-partida" data-id="'+p.id+'">Editar</button></div>').join('')+'</article><button class="primary wide" data-action="editar-partida">＋ Nueva partida</button><p class="footer-note">Gestiona los grupos y subtipos en su sección. La activación por año se modifica en Presupuesto base. Desactivar el maestro no borra el histórico.</p>';
 if(seccion==='ejercicios')return cab+datos.ejercicios.slice().sort((a,b)=>a.anio-b.anio).map(e=>'<article class="card"><div class="row"><div><strong>Ejercicio '+e.anio+'</strong><div class="muted">'+esc(e.estado)+'</div></div><span class="chip">'+euro(cent(e.objetivo_traspaso_mensual))+'/mes</span></div><button class="secondary wide" data-action="editar-ejercicio" data-year="'+e.anio+'">Editar ejercicio</button></article>').join('')+'<button class="primary wide" data-action="nuevo-ejercicio">＋ Crear o duplicar ejercicio</button>';
 if(seccion==='cierres')return cab+selector+'<article class="card compact">'+datos.vista_resumen_mensual.filter(x=>x.ejercicio===anio).map(x=>'<div class="tx-line"><div><div class="tx-title">'+meses[Number(x.mes.slice(5,7))-1]+' '+x.ejercicio+'</div><small>'+ (x.cerrado?'Cerrado':'Abierto · '+euro(cent(x.gastos_pendientes))+' pendientes')+'</small></div><button class="text" data-action="ir-mes" data-month="'+x.mes+'">Revisar ›</button></div>').join('')+'</article>';
 if(seccion==='mensual'){
 const numero=mesConfig||Number(r.mes.slice(5,7)),mes=anio+'-'+String(numero).padStart(2,'0')+'-01';
 const selectorMes='<label class="config-year">Mes<select id="mes-config">'+meses.map((n,i)=>'<option value="'+(i+1)+'" '+(i+1===numero?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
 const cerrado=datos.vista_resumen_mensual.find(x=>x.mes===mes)?.cerrado;
 const partidas=datos.vista_control_mensual.filter(p=>p.mes===mes&&(p.activa_maestro&&p.activa_ejercicio||Number(p.importe_previsto)>0)).sort((a,b)=>a.orden-b.orden);
 const fila=p=>'<div class="tx-line"><div><div class="tx-title">'+esc(p.partida)+'</div><small>'+esc(p.grupo)+'</small></div><div class="tx-right">'+euro(cent(p.importe_previsto))+'<button data-action="editar-mes" data-id="'+esc(p.id_partida)+'" data-month="'+esc(mes)+'" '+(cerrado?'disabled':'')+'>Editar</button>'+'</div></div>';
 const resumen=resumenMes(datos,mes);
 const traspaso=(titulo,tipo,importe,ajustado)=>'<div class="tx-line"><div><div class="tx-title">'+titulo+'</div><small>'+(ajustado?'Ajustado para este mes':'Previsión habitual')+'</small></div><div class="tx-right">'+euro(importe)+'<button data-action="editar-prevision-traspaso" data-direccion="'+tipo+'" data-month="'+esc(mes)+'" '+(cerrado?'disabled':'')+'>Editar</button></div></div>';
 return cab+selector+selectorMes+bloquesPresupuesto(partidas,fila)+'<h3 class="section presupuesto-tipo">Traspasos y ahorro</h3><article class="card compact">'+traspaso('Traspaso entre cuentas','entrada',resumen.traspasoEntradaPrevisto,resumen.entradaAjustada)+traspaso('Aportación al ahorro','ahorro',resumen.objetivoAhorroMes,resumen.ahorroAjustado)+'</article><button class="secondary wide" data-action="config" data-section="base">Ir al presupuesto base</button>';
 }
 if(seccion==='base'){
 const partidas=datos.partidas.filter(p=>p.activa||datos.presupuesto_base.some(b=>b.ejercicio===anio&&b.id_partida===p.id)).sort((a,b)=>a.orden-b.orden);
 const fila=p=>{
 const b=datos.presupuesto_base.find(x=>x.ejercicio===anio&&x.id_partida===p.id);
 const calendario=b?.meses?.length===12?'Todos los meses':b?.meses?.length?b.meses.map(m=>meses[m-1]).join(' · '):'Sin programación';
 return '<div class="tx-line"><div><div class="tx-title">'+esc(p.nombre)+'</div><small>'+esc(p.grupo)+' · '+(b?.activa?'Activa este ejercicio':'No activa')+'</small><small>'+esc(calendario)+'</small></div><div class="tx-right">'+euro(cent(b?.importe_previsto))+'<button data-action="editar-base" data-id="'+p.id+'">Editar</button>'+'</div></div>';
 };
 const ejercicio=datos.ejercicios.find(e=>e.anio===anio);
 const ahorro='<h3 class="section presupuesto-tipo">Ahorro</h3><article class="card compact"><div class="tx-line"><div><div class="tx-title">Objetivo habitual de ahorro</div><small>Importe por mes · '+anio+'</small></div><div class="tx-right">'+euro(cent(ejercicio?.objetivo_traspaso_mensual))+'<button data-action="editar-objetivo-ahorro" data-year="'+anio+'" '+(ejercicio?.estado==='cerrado'?'disabled':'')+'>Editar</button></div></div><p class="muted small">Los ingresos destinados al ahorro se suman al objetivo habitual. Puedes cambiar el total en cada mes sin modificar este objetivo.</p></article>';
 return cab+selector+bloquesPresupuesto(partidas,fila)+ahorro+'<button class="secondary wide" data-action="editar-partida">＋ Crear partida</button>';
 }
 return cab;
}
