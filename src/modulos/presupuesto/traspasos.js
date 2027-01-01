import {euro,esc,signed,dateLabel,cent} from '../../utilidades/formato.js';
import {icon} from '../../componentes/iconos.js';
const tono=n=>n<0?'negative':n>0?'positive':'';
// La cabecera y la partida de traspaso comparten las mismas cifras.
export function totalesTraspaso(r,direccion){
 const ahorro=direccion==='ahorro';
 const previsto=ahorro?(r.objetivoAhorroMes??r.objetivo??0):(r.traspasoEntradaPrevisto||0);
 const real=ahorro?(r.aportado||0):(r.traspasosEntradaTotal||0);
 // Mientras no se haya aportado nada, la previsión sigue pendiente;
 // solo al registrar un real o cerrar el mes se evalúa el objetivo de ahorro.
 const desviacion=ahorro&&!r.cerrado&&real===0?null:real-previsto;
 return {previsto,real,restante:r.cerrado?0:Math.max(0,previsto-real),desviacion};
}
// Son filas del presupuesto calculadas desde el movimiento único de traspaso.
export function filaTraspasos(r,direccion,ordenando=false,edicion=null){
 const ahorro=direccion==='ahorro';
 const movimientos=(ahorro?r.traspasosAhorro:r.traspasosEntrada)||[];
 const {previsto:previo,real,restante:resta,desviacion:desv}=totalesTraspaso(r,direccion);
 const titulo=ahorro?'Aportación al ahorro':'Traspaso entre cuentas';
 const bloquear=r.cerrado||r.futuro;
 const ajustado=ahorro?r.ahorroAjustado:r.entradaAjustada;
 const activo=edicion?.direccionTraspaso===direccion&&!ordenando;
 const base=ahorro?(r.objetivoAhorroBase??r.objetivoAhorroMes??r.objetivo??0):0;
 const editor=activo?'<div class="lapiz-editor"><div class="real-editor-title"><strong>Editar partida</strong><button type="button" class="text" data-action="cancelar-real" aria-label="Cerrar editor">✕</button></div><form data-previsto-traspaso-form data-month="'+esc(r.mes)+'" data-direccion="'+direccion+'" class="previsto-editor"><label>Importe previsto (€)<input type="number" inputmode="decimal" min="0" max="9999999999.99" step="0.01" name="importe" value="'+esc(previo/100)+'" required></label><button type="submit" class="secondary">Guardar previsto</button><p class="form-error" aria-live="polite"></p></form><div class="muted small">Solo modifica este mes. '+(ahorro?'El importe incluye cualquier extra que quieras ahorrar.':'No modifica los saldos reales.')+'</div>'+(ajustado?'<button type="button" class="text" data-action="restaurar-traspaso" data-direccion="'+direccion+'">Restaurar previsto habitual ('+euro(base)+')</button>':'')+(!bloquear?'<div class="real-tickets"><small>Real registrado</small>'+movimientos.map(m=>'<div class="real-ticket"><span>'+esc(dateLabel(m.fecha))+' · '+euro(cent(m.importe))+'</span><button type="button" class="text" data-action="editar-traspaso-real" data-direccion="'+direccion+'" data-id="'+esc(m.id)+'">Editar</button></div>').join('')+'<button type="button" class="text" data-action="nuevo-traspaso" data-direccion="'+direccion+'">Registrar traspaso real</button></div>':'')+'</div>':'';

 const acciones=ordenando?'':'<div class="budget-actions"><button class="budget-icon coin-btn" data-action="nuevo-traspaso" data-direccion="'+direccion+'" '+(bloquear?'disabled':'')+' aria-label="'+esc('Registrar '+titulo)+'">'+icon('coins')+'</button><button class="budget-icon pencil-btn" data-action="editar-traspaso" data-direccion="'+direccion+'" '+(r.cerrado?'disabled':'')+' aria-label="'+esc('Editar '+titulo)+'">'+icon('pencil')+'</button></div>';
 return '<div class="budget-row"><div class="budget-head"><span class="budget-name-extra">'+titulo+(ajustado?'<span class="chip">Ajustado</span>':'')+'</span>'+acciones+'</div><div class="budget-numbers"><div><small>Previsto</small><b class="'+(ahorro&&previo?'objetivo':'')+'">'+euro(previo)+'</b></div><div><small>Real</small><b class="'+tono(real)+'">'+euro(real)+'</b></div><div><small>Desv.</small><b class="'+tono(desv)+'">'+(desv===null?'—':signed(desv))+'</b></div><div><small>Pendiente</small><b>'+euro(resta)+'</b></div></div><div class="muted small">'+(ahorro?(ajustado?'Previsión ajustada para este mes':r.extrasAhorroPrevistos?'Objetivo habitual + ingresos previstos para ahorro':'De pagos a ahorro · objetivo mensual'):'De ahorro u otra cuenta a pagos')+'</div>'+editor+'</div>';
}
export function tarjetaAhorro(r,ordenando=false,edicion=null){
 return '<article class="card compact"><div class="budget-group-header"><h3 class="group-title">Ahorro del mes</h3></div>'+filaTraspasos(r,'ahorro',ordenando,edicion)+'</article>';
}
