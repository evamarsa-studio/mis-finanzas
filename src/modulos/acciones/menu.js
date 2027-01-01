import {esc,monthName,monthOf,today} from '../../utilidades/formato.js';
import {resumenMes} from '../../utilidades/finanzas.js';
import {icon} from '../../componentes/iconos.js';
import {mesEditable,registroDisponible} from './calculos.js';
export function menuAcciones(datos,mes,acciones){
 const dialog=document.getElementById('dialog');
 const meses=datos.ejercicios.slice().sort((a,b)=>a.anio-b.anio).flatMap(e=>Array.from({length:12},(_,i)=>e.anio+'-'+String(i+1).padStart(2,'0')+'-01').filter(m=>m>=monthOf(e.fecha_inicio||m)));
 const boton=(id,ico,titulo,detalle)=>'<button type="button" class="accion-menu" data-opcion="'+id+'"><span class="accion-menu-icono">'+icon(ico)+'</span><span><strong>'+esc(titulo)+'</strong><small>'+esc(detalle)+'</small></span>'+icon('chevron')+'</button>';
 dialog.innerHTML='<section class="acciones-dialog"><div class="row"><h2>¿Qué quieres hacer?</h2><button class="text" type="button" data-cerrar aria-label="Cerrar">✕</button></div><label>Mes<select id="accion-mes">'+meses.map(m=>'<option value="'+m+'" '+(m===mes?'selected':'')+'>'+esc(monthName(m))+'</option>').join('')+'</select></label><div class="acciones-menu-lista">'
 +boton('nuevo','plus','Nuevo movimiento','Anotar un importe o traspaso entre cuentas')
 +boton('lote','coins','Registrar pagos o cobros','Marcar varias partidas y confirmar sus importes')
 +boton('redistribuir','movements','Mover presupuesto','Reasignar dinero previsto entre partidas')+'</div><p class="muted small" id="accion-estado"></p></section>';
 const selector=dialog.querySelector('#accion-mes');
 if(!meses.includes(mes))selector.value=meses.includes(monthOf(today()))?monthOf(today()):meses[0];
 function habilitar(){
  const r=resumenMes(datos,selector.value),real=registroDisponible(r),editable=mesEditable(r);
  dialog.querySelector('[data-opcion=nuevo]').disabled=!real;
  dialog.querySelector('[data-opcion=lote]').disabled=!real;
  dialog.querySelector('[data-opcion=redistribuir]').disabled=!editable;
  dialog.querySelector('#accion-estado').textContent=!editable?'Mes cerrado o no disponible. Elige otro mes.':!real?'Mes futuro: puedes redistribuir el presupuesto, pero aún no registrar pagos o cobros.':'';
 }
 selector.onchange=habilitar;dialog.oncancel=null;
 dialog.querySelector('[data-cerrar]').onclick=()=>dialog.close();
 for(const b of dialog.querySelectorAll('[data-opcion]'))b.onclick=()=>{try{acciones[b.dataset.opcion](selector.value);}catch(e){dialog.querySelector('#accion-estado').textContent=e.message;}};
 habilitar();if(!dialog.open)dialog.showModal();
}
