import {euro,esc,signed} from '../../utilidades/formato.js';
import {icon} from '../../componentes/iconos.js';
const tono=n=>n<0?'negative':n>0?'positive':'';
// Son filas del presupuesto calculadas desde el movimiento único de traspaso.
export function filaTraspasos(r,direccion,ordenando=false){
 const ahorro=direccion==='ahorro';
 const movimientos=(ahorro?r.traspasosAhorro:r.traspasosEntrada)||[];
 const previo=ahorro?(r.objetivoAhorroMes??r.objetivo??0):0;
 const real=ahorro?(r.aportado||0):(r.traspasosEntradaTotal||0);
 const resta=ahorro?Math.max(0,previo-real):0,desv=real-previo;
 const titulo=ahorro?'Aportación al ahorro':'Traspaso entre cuentas';
 const bloquear=r.cerrado||r.futuro;
 const acciones=ordenando?'':'<div class="budget-actions"><button class="budget-icon coin-btn" data-action="nuevo-traspaso" data-direccion="'+direccion+'" '+(bloquear?'disabled':'')+' aria-label="'+esc('Registrar '+titulo)+'">'+icon('coins')+'</button><button class="budget-icon pencil-btn" data-action="editar-traspaso" data-direccion="'+direccion+'" '+(bloquear||!movimientos.length?'disabled':'')+' aria-label="'+esc('Editar '+titulo)+'">'+icon('pencil')+'</button></div>';
 return '<div class="budget-row"><div class="budget-head"><span class="budget-name-extra">'+titulo+'</span>'+acciones+'</div><div class="budget-numbers"><div><small>Previsto</small><b class="'+(ahorro&&previo?'objetivo':'')+'">'+euro(previo)+'</b></div><div><small>Real</small><b class="'+tono(real)+'">'+euro(real)+'</b></div><div><small>Desv.</small><b class="'+tono(desv)+'">'+signed(desv)+'</b></div><div><small>'+(ahorro?'Por aportar':'Pendiente')+'</small><b>'+euro(resta)+'</b></div></div><div class="muted small">'+(ahorro?(r.extrasAhorroPrevistos?'Objetivo habitual + ingresos previstos para ahorro':'De pagos a ahorro · objetivo mensual'):'De ahorro u otra cuenta a pagos')+'</div></div>';
}
export function tarjetaAhorro(r,ordenando=false){
 return '<article class="card compact"><div class="budget-group-header"><h3 class="group-title">Ahorro del mes</h3></div>'+filaTraspasos(r,'ahorro',ordenando)+'</article>';
}
