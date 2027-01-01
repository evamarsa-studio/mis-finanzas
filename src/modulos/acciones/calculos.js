import {monthOf,today} from '../../utilidades/formato.js';
import {grupoVisual,ordenGrupo} from '../presupuesto/orden.js';
export const MAX_CENTIMOS=999999999999;
export function importeCentimos(valor){
 const s=String(valor??'').trim().replace(',','.');
 if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw new Error('Introduce un importe positivo, con un máximo de dos decimales.');
 const n=Math.round(Number(s)*100);
 if(!Number.isSafeInteger(n)||n<=0||n>MAX_CENTIMOS)throw new Error('Introduce un importe positivo válido.');
 return n;
}
export function mesEditable(r){
 return Boolean(r.ejercicio&&r.ejercicio.estado!=='cerrado'&&!r.cerrado&&r.mes>=monthOf(r.ejercicio.fecha_inicio||r.mes));
}
export function registroDisponible(r,ahora=today()){return mesEditable(r)&&r.mes<=monthOf(ahora);}
export function limiteFecha(r,ahora=today()){
 const [a,m]=r.mes.split('-').map(Number),fin=r.mes.slice(0,8)+String(new Date(a,m,0).getDate()).padStart(2,'0');
 return fin<ahora?fin:ahora;
}
export function filasRegistro(r){
 return r.partidas.filter(p=>['ingreso','gasto'].includes(p.tipo)&&p.activa_maestro!==false&&p.vigente!==false&&(p.activa_ejercicio||p.cantidad||p.previsto>0))
 .slice().sort((a,b)=>ordenGrupo(grupoVisual(a))-ordenGrupo(grupoVisual(b))||a.orden-b.orden);
}
export function prepararLote(r,cuentas,seleccion,ahora=today()){
 if(!registroDisponible(r,ahora))throw new Error('Selecciona un mes abierto que ya haya comenzado.');
 if(!seleccion.length)throw new Error('Marca al menos un pago o cobro.');
 if(seleccion.length>100)throw new Error('Puedes registrar hasta 100 movimientos de una vez.');
 const filas=filasRegistro(r),ids=new Set(),partidas=new Set();
 return seleccion.map(s=>{
  const p=filas.find(p=>p.id_partida===s.partida);
  if(!p||ids.has(s.id)||partidas.has(s.partida))throw new Error('Hay una partida no disponible o repetida.');
  ids.add(s.id);partidas.add(s.partida);
  const c=cuentas.find(c=>c.id===s.cuenta&&c.activa!==false);
  if(!c||c.fecha_apertura&&c.fecha_apertura>s.fecha)throw new Error('Selecciona una cuenta válida para '+p.partida+'.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s.fecha)||s.fecha<r.mes||s.fecha>limiteFecha(r,ahora))throw new Error('Revisa la fecha de '+p.partida+'.');
  return {id:s.id,fecha:s.fecha,tipo:p.tipo,id_cuenta:c.id,id_partida:p.id_partida,importe:importeCentimos(s.importe)/100};
 });
}
export const disponibleReasignar=p=>Math.max(0,p.previsto-p.real);
export function partidasReasignables(r,datos){
 const existentes=new Set((datos.presupuesto_mensual||[]).filter(p=>p.mes===r.mes).map(p=>p.id_partida));
 return filasRegistro(r).filter(p=>p.tipo==='gasto'&&p.activa_maestro&&p.activa_ejercicio&&existentes.has(p.id_partida));
}
export function prepararReasignacion(r,datos,origen,destino,importe){
 if(!mesEditable(r))throw new Error('Reabre el mes antes de cambiar el presupuesto.');
 const filas=partidasReasignables(r,datos),o=filas.find(p=>p.id_partida===origen),d=filas.find(p=>p.id_partida===destino);
 if(!o||!d||o===d)throw new Error('Selecciona dos partidas de gasto distintas.');
 const n=importeCentimos(importe);
 if(n>disponibleReasignar(o))throw new Error('El importe supera lo que queda sin gastar en '+o.partida+'.');
 if(d.previsto+n>MAX_CENTIMOS)throw new Error('El importe de destino excede el máximo permitido.');
 return {origen:o,destino:d,importe:n,origenFinal:o.previsto-n,destinoFinal:d.previsto+n,
  rpc:{p_mes:r.mes,p_origen:o.id_partida,p_destino:d.id_partida,p_importe:n/100,p_previsto_origen:o.previsto/100,p_previsto_destino:d.previsto/100}};
}
