import {cent,euro,esc,dateLabel,monthOf,today} from '../../utilidades/formato.js';
import {importeSugerido} from '../../utilidades/finanzas.js';

// El real siempre sale del libro de movimientos, no se guarda un segundo importe en presupuesto.
export function prepararReal(r,partida,cuentas,idMovimiento,fechaActual=today()){
 if(!partida||r.cerrado||r.mes>monthOf(fechaActual))throw new Error('No puedes registrar el real de un mes cerrado o futuro.');
 const registrados=r.movimientos.filter(m=>m.id_partida===partida.id_partida&&m.tipo===partida.tipo)
 .slice().sort((a,b)=>b.fecha.localeCompare(a.fecha)||String(b.fecha_creacion||'').localeCompare(String(a.fecha_creacion||'')));
 const movimiento=idMovimiento?registrados.find(m=>m.id===idMovimiento):partida.es_recibo_fijo?registrados[0]:null;
 if(idMovimiento&&!movimiento)throw new Error('No se encontró el movimiento de esta partida.');
 const disponibles=cuentas.filter(c=>c.activa||c.id===movimiento?.id_cuenta);
 if(!disponibles.length)throw new Error('Crea primero una cuenta.');
 const cuenta=movimiento?.id_cuenta||(partida.grupo==='Extraordinarios'?disponibles.find(c=>c.tipo==='ahorro')?.id:null)||disponibles.find(c=>c.tipo==='pagos')?.id||disponibles[0].id;
 const [anio,mes]=r.mes.split('-').map(Number),fin=r.mes.slice(0,8)+String(new Date(anio,mes,0).getDate()).padStart(2,'0');
 return {registrados,movimiento,disponibles,cuenta,importe:movimiento?.importe??importeSugerido(partida),
  fecha:movimiento?.fecha||(r.mes===monthOf(fechaActual)?fechaActual:r.mes),maxFecha:fin<fechaActual?fin:fechaActual};
}
export function datosReal(r,partida,cuentas,idMovimiento,valores,fechaActual=today()){
 const e=prepararReal(r,partida,cuentas,idMovimiento,fechaActual);
 const raw=String(valores.importe??'').trim().replace(',','.'),importe=Number(raw);
 if(!raw||!Number.isFinite(importe)||importe<0)throw new Error('Introduce un importe real válido.');
 const fecha=String(valores.fecha||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||fecha<r.mes||fecha>e.maxFecha)throw new Error('La fecha debe pertenecer al mes seleccionado y no ser futura.');
 if(!e.disponibles.some(c=>c.id===valores.cuenta))throw new Error('Selecciona una cuenta válida.');
 const body={tipo:partida.tipo,fecha,id_cuenta:valores.cuenta,id_cuenta_destino:null,id_partida:partida.id_partida,importe:Math.round(importe*100)/100,descripcion:e.movimiento?.descripcion??''};
 return {id:e.movimiento?.id||null,body};
}
export function editorReal(r,partida,cuentas,idMovimiento){
 let e;
 try{e=prepararReal(r,partida,cuentas,idMovimiento);}catch(err){return '<p class="form-error">'+esc(err.message)+'</p>';}
 const {registrados,movimiento,disponibles,cuenta,importe,fecha,maxFecha}=e;
 const cuentaActual=disponibles.find(c=>c.id===cuenta);
 const label=partida.tipo==='ingreso'?'Importe cobrado':'Importe pagado';
 const historia=registrados.length?'<div class="real-tickets"><small>Movimientos registrados</small>'+registrados.map(m=>'<div class="real-ticket"><span>'+esc(dateLabel(m.fecha))+' · '+euro(cent(m.importe))+'</span><button type="button" class="text" data-action="editar-real-tique" data-id="'+esc(partida.id_partida)+'" data-movimiento="'+esc(m.id)+'" '+(m.id===movimiento?.id?'disabled':'')+'>Editar</button></div>').join('')+(!partida.es_recibo_fijo&&movimiento?'<button type="button" class="text wide" data-action="real-partida" data-id="'+esc(partida.id_partida)+'" data-nuevo="1">＋ Añadir otro tique</button>':'')+'</div>':'';
 return '<div class="real-editor"><form data-real-form data-id="'+esc(partida.id_partida)+'" data-movimiento="'+esc(movimiento?.id||'')+'"><div class="real-editor-title"><strong>'+esc(movimiento?'Corregir importe real':registrados.length?'Añadir importe real':'Registrar importe real')+'</strong><button type="button" class="text" data-action="cancelar-real" aria-label="Cancelar edición del real">✕</button></div>'+
 '<label>'+label+' (€)<input name="importe" type="number" inputmode="decimal" min="0" step="0.01" value="'+esc(importe)+'" required placeholder="0,00"></label>'+
 '<details class="real-details"><summary>'+esc(cuentaActual?.nombre||'Cuenta')+' · '+esc(dateLabel(fecha))+' <span>Cambiar</span></summary><div class="real-fields"><label>Cuenta<select name="cuenta">'+disponibles.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===cuenta?'selected':'')+'>'+esc(c.nombre+' '+(c.identificador||''))+'</option>').join('')+'</select></label><label>Fecha<input type="date" name="fecha" min="'+esc(r.mes)+'" max="'+esc(maxFecha)+'" value="'+esc(fecha)+'" required></label></div></details>'+
 '<div class="real-actions"><button type="button" class="secondary" data-action="cancelar-real">Cancelar</button><button type="submit" class="primary">Guardar real</button></div><p class="form-error" aria-live="polite"></p></form>'+historia+'</div>';
}
