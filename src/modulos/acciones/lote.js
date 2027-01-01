import {euro,esc,monthName,today,monthOf} from '../../utilidades/formato.js';
import {resumenMes} from '../../utilidades/finanzas.js';
import {grupoVisual} from '../presupuesto/orden.js';
import {formulario} from '../../componentes/formularios.js';
import {rpc} from '../../servicios/api.js';
import {filasRegistro,registroDisponible,limiteFecha,prepararLote,importeCentimos} from './calculos.js';

const opt=(v,n)=>'<option value="'+esc(v)+'">'+esc(n)+'</option>';
const opcionesCuenta=cuentas=>cuentas.map(c=>opt(c.id,c.nombre+' '+(c.identificador||''))).join('');
const normalizar=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function contenidoLote(r,cuentas,ahora=today()){
 const filas=filasRegistro(r),fecha=r.mes===monthOf(ahora)?ahora:r.mes,max=limiteFecha(r,ahora);
 return '<div class="lote-filtros"><label>Tipo<select name="tipo_filtro"><option value="gasto">Pagos</option><option value="ingreso">Cobros</option><option value="todos">Todos</option></select></label><label>Mostrar<select name="estado_filtro"><option value="pendientes">Pendientes</option><option value="todos">Todas las partidas</option></select></label></div>'
 +'<div class="lote-filtros"><label>Cuenta habitual<select name="cuenta_comun">'+opcionesCuenta(cuentas)+'</select></label><label>Fecha habitual<input name="fecha_comun" type="date" min="'+r.mes+'" max="'+max+'" value="'+fecha+'" required></label></div>'
 +'<input type="search" name="buscar" placeholder="Buscar partida…" aria-label="Buscar partida"><div class="lote-lista">'+filas.map(p=>'<div class="lote-fila" data-partida="'+esc(p.id_partida)+'" data-tipo="'+esc(p.tipo)+'" data-pendiente="'+(p.restante>0?'1':'0')+'" data-busqueda="'+esc(normalizar(p.partida+' '+grupoVisual(p)+' '+p.subtipo))+'"><div class="lote-linea"><label class="lote-marca"><input type="checkbox" name="seleccionar" value="'+esc(p.id_partida)+'"><span><strong>'+esc(p.partida)+'</strong><small>'+esc(grupoVisual(p))+' · Pend. '+euro(p.restante)+'</small>'+(p.cantidad?'<small>Real registrado: '+euro(p.real)+'</small>':'')+'</span></label><label class="lote-importe"><span>Importe (€)</span><input type="number" step="0.01" min="0.01" max="9999999999.99" inputmode="decimal" name="importe_'+esc(p.id_partida)+'" placeholder="0,00" value="'+(p.restante>0?p.restante/100:'')+'" disabled></label></div>'
 +'<details class="lote-opciones" hidden><summary>Cambiar cuenta o fecha</summary><div class="lote-filtros"><label>Cuenta<select name="cuenta_'+esc(p.id_partida)+'" disabled>'+opt('','Cuenta habitual')+opcionesCuenta(cuentas)+'</select></label><label>Fecha<input type="date" name="fecha_'+esc(p.id_partida)+'" min="'+r.mes+'" max="'+max+'" disabled></label></div></details></div>').join('')+'<p class="empty" id="lote-vacio" hidden>No hay partidas con estos filtros.</p></div>'
 +'<div class="lote-total" aria-live="polite"><strong id="lote-numero">0 seleccionados</strong><span id="lote-pagos">Pagos: '+euro(0)+'</span><span id="lote-cobros">Cobros: '+euro(0)+'</span></div>';
}
export function registrarLote(estado,mes){
 const {datos}=estado,r=resumenMes(datos,mes),cuentas=datos.cuentas.filter(c=>c.activa!==false);
 if(!registroDisponible(r))throw new Error('Selecciona un mes abierto que ya haya comenzado.');
 if(!cuentas.length)throw new Error('Necesitas una cuenta activa.');
 const ids=new Map(),idPara=partida=>{if(!ids.has(partida))ids.set(partida,crypto.randomUUID());return ids.get(partida);};
 // Si la respuesta se pierde, los mismos identificadores permiten reintentar
 // exactamente el mismo lote sin registrar dos veces los mismos importes.
 let pendienteEnvio=null;
 formulario('Registrar pagos o cobros · '+monthName(mes),contenidoLote(r,cuentas),async(fd)=>{
  const seleccion=fd.getAll('seleccionar').map(partida=>({id:idPara(partida),partida,importe:fd.get('importe_'+partida),cuenta:fd.get('cuenta_'+partida)||fd.get('cuenta_comun'),fecha:fd.get('fecha_'+partida)||fd.get('fecha_comun')}));
  const lote=prepararLote(r,cuentas,seleccion);
  const serial=JSON.stringify(lote);
  if(pendienteEnvio&&pendienteEnvio!==serial)throw new Error('No cambies el lote tras un error de conexión. Revisa Movimientos o reintenta los mismos importes.');
  pendienteEnvio=serial;
  try{
   const n=await rpc('registrar_movimientos_lote',{p_mes:mes,p_movimientos:lote});
   if(Number(n)!==lote.length)throw new Error('No se pudo confirmar el lote.');
  }catch(e){if(e.status&&e.status>=400&&e.status<500)pendienteEnvio=null;throw e;}
  estado.mes=mes;return lote.length+' movimientos registrados';
 },{texto:'Registrar seleccionados',alAbrir:form=>{
  const filas=[...form.querySelectorAll('.lote-fila')],btn=form.querySelector('[type=submit]');
  form.elements.cuenta_comun.value=cuentas.find(c=>c.tipo==='pagos')?.id||cuentas[0].id;
  function refrescar(){
   const tipo=form.elements.tipo_filtro.value,pend=form.elements.estado_filtro.value==='pendientes',buscar=normalizar(form.elements.buscar.value);
   let n=0,pagos=0,cobros=0,visibles=0;
   for(const fila of filas){
    const checked=fila.querySelector('[name=seleccionar]').checked,importe=fila.querySelector('.lote-importe input');
    importe.disabled=!checked;importe.required=checked;
    fila.querySelector('.lote-opciones').hidden=!checked;
    for(const input of fila.querySelectorAll('.lote-opciones input,.lote-opciones select'))input.disabled=!checked;
    fila.classList.toggle('seleccionado',checked);
    const visible=checked||((tipo==='todos'||fila.dataset.tipo===tipo)&&(!pend||fila.dataset.pendiente==='1')&&fila.dataset.busqueda.includes(buscar));
    fila.hidden=!visible;if(visible)visibles++;
    if(checked){n++;let c=0;try{c=importeCentimos(importe.value);}catch{}if(fila.dataset.tipo==='gasto')pagos+=c;else cobros+=c;}
   }
   form.querySelector('#lote-vacio').hidden=visibles!==0;
   form.querySelector('#lote-numero').textContent=n+' seleccionados';
   form.querySelector('#lote-pagos').textContent='Pagos: '+euro(pagos);
   form.querySelector('#lote-cobros').textContent='Cobros: '+euro(cobros);
   btn.disabled=n===0;
  }
  form.addEventListener('change',refrescar);form.addEventListener('input',refrescar);refrescar();
 }});
}
