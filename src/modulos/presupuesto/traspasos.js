import {euro,esc,signed} from '../../utilidades/formato.js';
import {icon} from '../../componentes/iconos.js';
// Fila calculada: no es una partida persistida ni un segundo movimiento.
export function filaTraspasos(r,direccion,ordenando=false){
 const entrada=direccion==='entrada';
 const movimientos=(entrada?r.traspasosEntrada:r.traspasosSalida)||[];
 const importe=(entrada?r.traspasosEntradaTotal:r.traspasosSalidaTotal)||0;
 const titulo=entrada?'Traspasos de otras cuentas':'Traspasos a otras cuentas';
 const bloquear=r.cerrado||r.futuro||ordenando;
 const acciones=ordenando?'':'<div class="budget-actions"><button class="budget-icon coin-btn" data-action="nuevo-traspaso" data-direccion="'+direccion+'" '+(bloquear?'disabled':'')+' aria-label="'+esc('Registrar '+titulo)+'">'+icon('coins')+'</button><button class="budget-icon pencil-btn" data-action="editar-traspaso" data-direccion="'+direccion+'" '+(!movimientos.length||bloquear?'disabled':'')+' aria-label="'+esc('Editar '+titulo)+'">'+icon('pencil')+'</button></div>';
 return '<div class="budget-row traspaso-automatico"><div class="budget-head"><span class="budget-name-extra">'+titulo+'<span class="chip">Automático</span></span>'+acciones+'</div><div class="budget-numbers"><div><small>Previsto</small><b>'+euro(0)+'</b></div><div><small>Real</small><b>'+(movimientos.length?euro(importe):'—')+'</b></div><div><small>Desv.</small><b class="'+(importe?(entrada?'positive':'negative'):'')+'">'+(movimientos.length?signed(entrada?importe:-importe):'—')+'</b></div><div><small>Pendiente</small><b>'+euro(0)+'</b></div></div></div>';
}
