import {euro,esc,signed,cent,dateLabel} from '../../utilidades/formato.js';
import {icon} from '../../componentes/iconos.js';
const tono=n=>n<0?'negative':n>0?'positive':'';
// Un único registro por transferencia; cada cuenta refleja su signo.
export function tarjetaTraspasos(r){
 const cuentas=r.traspasosPorCuenta||[],movimientos=r.traspasos||[];
 const nombres=new Map(cuentas.map(c=>[c.id,c.nombre]));
 const bloqueado=r.cerrado||r.futuro;
 const cambios=cuentas.map(c=>'<div class="row"><span>'+esc(c.nombre)+' '+esc(c.identificador||'')+'</span><strong class="'+tono(c.neto)+'">'+signed(c.neto)+'</strong></div>').join('');
 const detalle=movimientos.map(m=>'<div class="tx-line"><div><div class="tx-title">'+esc(nombres.get(m.id_cuenta)||'Cuenta de origen')+' → '+esc(nombres.get(m.id_cuenta_destino)||'Cuenta de destino')+'</div><small>'+esc(dateLabel(m.fecha))+'</small></div><div class="tx-right">'+euro(cent(m.importe))+'<button class="budget-icon pencil-btn" data-action="editar-traspaso" data-id="'+esc(m.id)+'" '+(bloqueado?'disabled':'')+' aria-label="Editar traspaso">'+icon('pencil')+'</button></div></div>').join('');
 return '<article class="card compact"><div class="budget-group-header"><h3 class="group-title">Traspasos entre cuentas</h3><button class="budget-icon coin-btn" data-action="nuevo-traspaso" data-direccion="general" '+(bloqueado?'disabled':'')+' aria-label="Registrar traspaso">'+icon('coins')+'</button></div>'+cambios+(detalle?'<div class="divider"></div>'+detalle:'')+'<p class="muted small">Se resta de la cuenta de origen y se suma a la de destino. No es un ingreso ni un gasto.</p></article>';
}
