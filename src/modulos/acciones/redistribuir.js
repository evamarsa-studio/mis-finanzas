import {euro,esc,monthName} from '../../utilidades/formato.js';
import {resumenMes} from '../../utilidades/finanzas.js';
import {grupoVisual} from '../presupuesto/orden.js';
import {formulario} from '../../componentes/formularios.js';
import {rpc} from '../../servicios/api.js';
import {mesEditable,partidasReasignables,disponibleReasignar,prepararReasignacion,importeCentimos} from './calculos.js';
const opt=(v,n)=>'<option value="'+esc(v)+'">'+esc(n)+'</option>';
export function contenidoRedistribuir(filas){
 return '<label>Quitar presupuesto de<select name="origen">'+opt('','Selecciona la partida de origen')+filas.filter(p=>disponibleReasignar(p)>0).map(p=>opt(p.id_partida,p.partida+' · '+euro(disponibleReasignar(p))+' disponibles')).join('')+'</select></label>'
 +'<div id="redistribuir-origen" class="reasignar-info"></div><label>Añadir presupuesto a<select name="destino">'+opt('','Selecciona la partida de destino')+filas.map(p=>opt(p.id_partida,p.partida+' · '+grupoVisual(p))).join('')+'</select></label><div id="redistribuir-destino" class="reasignar-info"></div>'
 +'<div class="reasignar-importe"><label>Importe a mover (€)<input type="number" name="importe" inputmode="decimal" min="0.01" step="0.01" required placeholder="0,00"></label><button type="button" class="secondary" data-todo>Todo disponible</button></div>'
 +'<div id="reasignar-prevista" class="reasignar-prevista" hidden></div><p class="muted small">Solo cambia el presupuesto de este mes. No modifica los gastos reales, los saldos bancarios ni el presupuesto base.</p>';
}
export function redistribuir(estado,mes){
 const {datos}=estado,r=resumenMes(datos,mes),filas=partidasReasignables(r,datos);
 if(!mesEditable(r))throw new Error('Reabre el mes antes de cambiar el presupuesto.');
 if(filas.length<2||!filas.some(p=>disponibleReasignar(p)>0))throw new Error('No hay presupuesto de gasto disponible para mover en este mes.');
 formulario('Mover presupuesto · '+monthName(mes),contenidoRedistribuir(filas),async fd=>{
  const cambio=prepararReasignacion(r,datos,fd.get('origen'),fd.get('destino'),fd.get('importe'));
  await rpc('redistribuir_presupuesto_mensual',cambio.rpc);
  estado.mes=mes;return 'Presupuesto redistribuido';
 },{texto:'Confirmar cambio',alAbrir:form=>{
  const seleccion=()=>({o:filas.find(p=>p.id_partida===form.elements.origen.value),d:filas.find(p=>p.id_partida===form.elements.destino.value)});
  function refrescar(){
   const {o,d}=seleccion(),importe=form.elements.importe,prev=form.querySelector('#reasignar-prevista');
   const btn=form.querySelector('[type=submit]'),todo=form.querySelector('[data-todo]');
   for(const op of form.elements.destino.options)op.disabled=!!o&&op.value===o.id_partida;
   if(o&&d===o)form.elements.destino.value='';
   importe.max=o?disponibleReasignar(o)/100:0;todo.disabled=!o;
   form.querySelector('#redistribuir-origen').textContent=o?'Previsto: '+euro(o.previsto)+' · Pagado: '+euro(o.real)+' · Disponible: '+euro(disponibleReasignar(o)):'';
   form.querySelector('#redistribuir-destino').textContent=d&&d!==o?'Previsto: '+euro(d.previsto)+' · Pagado: '+euro(d.real):'';
   prev.hidden=true;btn.disabled=true;
   try{
    const c=prepararReasignacion(r,datos,o?.id_partida,d?.id_partida,importe.value);
    prev.hidden=false;prev.innerHTML='<div class="reasignar-fila"><strong>'+esc(c.origen.partida)+'</strong><span>'+euro(c.origen.previsto)+' <b>→ '+euro(c.origenFinal)+'</b></span></div><div class="reasignar-fila"><strong>'+esc(c.destino.partida)+'</strong><span>'+euro(c.destino.previsto)+' <b>→ '+euro(c.destinoFinal)+'</b></span></div>';
    btn.disabled=false;
   }catch{}
  }
  form.querySelector('[data-todo]').onclick=()=>{const {o}=seleccion();if(o){form.elements.importe.value=disponibleReasignar(o)/100;refrescar();}};
  form.addEventListener('change',refrescar);form.addEventListener('input',refrescar);refrescar();
 }});
}
