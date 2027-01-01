import {cent,euro,esc,dateLabel,monthOf,today} from '../../utilidades/formato.js';
import {importeSugerido} from '../../utilidades/finanzas.js';

// El real siempre sale del libro de movimientos, no se guarda un segundo importe en presupuesto.
export function prepararReal(r,partida,cuentas,idMovimiento,fechaActual=today(),modo='editar'){
 if(!partida||r.cerrado||r.mes>monthOf(fechaActual))throw new Error('No puedes registrar el real de un mes cerrado o futuro.');
 const registrados=r.movimientos.filter(m=>m.id_partida===partida.id_partida&&m.tipo===partida.tipo)
 .slice().sort((a,b)=>b.fecha.localeCompare(a.fecha)||String(b.fecha_creacion||'').localeCompare(String(a.fecha_creacion||'')));
 const movimiento=idMovimiento?registrados.find(m=>m.id===idMovimiento):(modo==='nuevo'||modo==='monedas')?null:registrados[0];
 if(idMovimiento&&!movimiento)throw new Error('No se encontró el movimiento de esta partida.');
 const disponibles=cuentas.filter(c=>c.activa||c.id===movimiento?.id_cuenta);
 if(!disponibles.length)throw new Error('Crea primero una cuenta.');
 const cuenta=movimiento?.id_cuenta||(partida.grupo==='Extraordinarios'?disponibles.find(c=>c.tipo==='ahorro')?.id:null)||disponibles.find(c=>c.tipo==='pagos')?.id||disponibles[0].id;
 const [anio,mes]=r.mes.split('-').map(Number),fin=r.mes.slice(0,8)+String(new Date(anio,mes,0).getDate()).padStart(2,'0');
 return {registrados,movimiento,disponibles,cuenta,importe:movimiento?.importe??(modo==='nuevo'||(modo==='lapiz'&&!registrados.length)?'':importeSugerido(partida)),
  fecha:movimiento?.fecha||(r.mes===monthOf(fechaActual)?fechaActual:r.mes),maxFecha:fin<fechaActual?fin:fechaActual};
}
export function datosReal(r,partida,cuentas,idMovimiento,valores,fechaActual=today(),modo='editar'){
 const e=prepararReal(r,partida,cuentas,idMovimiento,fechaActual,modo);
 const raw=String(valores.importe??'').trim().replace(',','.'),importe=Number(raw);
 if(!raw||!Number.isFinite(importe)||importe<0)throw new Error('Introduce un importe real válido.');
 const fecha=String(valores.fecha||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||fecha<r.mes||fecha>e.maxFecha)throw new Error('La fecha debe pertenecer al mes seleccionado y no ser futura.');
 if(!e.disponibles.some(c=>c.id===valores.cuenta))throw new Error('Selecciona una cuenta válida.');
 const body={tipo:partida.tipo,fecha,id_cuenta:valores.cuenta,id_cuenta_destino:null,id_partida:partida.id_partida,importe:Math.round(importe*100)/100,descripcion:e.movimiento?.descripcion??''};
 return {id:e.movimiento?.id||null,body};
}
export function editorReal(r,partida,cuentas,idMovimiento,modo='editar'){
 let e;
 try{e=prepararReal(r,partida,cuentas,idMovimiento,today(),modo);}catch(err){return '<p class="form-error">'+esc(err.message)+'</p>';}
 const {registrados,movimiento,disponibles,cuenta,importe,fecha,maxFecha}=e;
 const cuentaActual=disponibles.find(c=>c.id===cuenta);
 const label=partida.tipo==='ingreso'?'Importe cobrado':'Importe pagado';
 const historia=modo!=='monedas'&&registrados.length?'<div class="real-tickets"><small>Movimientos registrados</small>'+registrados.map(m=>'<div class="real-ticket"><span>'+esc(dateLabel(m.fecha))+' · '+euro(cent(m.importe))+'</span><button type="button" class="text" data-action="editar-real-tique" data-id="'+esc(partida.id_partida)+'" data-movimiento="'+esc(m.id)+'" '+(m.id===movimiento?.id?'disabled':'')+'>Editar</button></div>').join('')+'</div>':'';
 return '<div class="real-editor"><form data-real-form data-id="'+esc(partida.id_partida)+'" data-movimiento="'+esc(movimiento?.id||'')+'" data-modo="'+esc(modo)+'"><div class="real-editor-title"><strong>'+esc(movimiento?'Editar importe real':modo==='monedas'?(partida.tipo==='ingreso'?'Registrar cobro':'Registrar pago'):modo==='nuevo'?'Añadir otro importe':'Registrar importe real')+'</strong>'+(modo==='lapiz'?'':'<button type="button" class="text" data-action="cancelar-real" aria-label="Cancelar edición del real">✕</button>')+'</div>'+
 (modo!=='monedas'&&registrados.length>1?'<div class="muted small">Real acumulado: '+euro(registrados.reduce((s,m)=>s+cent(m.importe),0))+'</div>':'')+'<label>'+label+' (€)<input name="importe" type="number" inputmode="decimal" min="0" step="0.01" value="'+esc(importe)+'" required placeholder="0,00"></label>'+
 '<details class="real-details"><summary>'+esc(cuentaActual?.nombre||'Cuenta')+' · '+esc(dateLabel(fecha))+' <span>Cambiar</span></summary><div class="real-fields"><label>Cuenta<select name="cuenta">'+disponibles.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===cuenta?'selected':'')+'>'+esc(c.nombre+' '+(c.identificador||''))+'</option>').join('')+'</select></label><label>Fecha<input type="date" name="fecha" min="'+esc(r.mes)+'" max="'+esc(maxFecha)+'" value="'+esc(fecha)+'" required></label></div></details>'+
 '<div class="real-actions"><button type="button" class="secondary" data-action="cancelar-real">Cancelar</button><button type="submit" class="primary">Guardar real</button></div><p class="form-error" aria-live="polite"></p></form>'+historia+'</div>';
}

// El lápiz permite modificar el previsto y corregir el real por separado, sin alterar un dato al guardar el otro.
export function editorLapiz(r,p,cuentas,idMovimiento){
 const previsto=
 '<form data-previsto-form data-id="'+esc(p.id_partida)+'" data-month="'+esc(r.mes)+'" class="previsto-editor"><label>Importe previsto (€)<input type="number" inputmode="decimal" min="0" step="0.01" name="importe" value="'+esc(p.previsto/100)+'" required></label><button type="submit" class="secondary">Guardar previsto</button><p class="form-error" aria-live="polite"></p></form>';
 const realEditable=r.mes<=monthOf(today());
 return '<div class="lapiz-editor"><div class="real-editor-title"><strong>Editar partida</strong><button type="button" class="text" data-action="cancelar-real" aria-label="Cerrar editor">✕</button></div>'+previsto+(realEditable?editorReal(r,p,cuentas,idMovimiento,'lapiz'):'')+'</div>';
}


// Cierra únicamente el editor que se acaba de guardar, nunca otro que se
// haya abierto mientras la operación estaba pendiente.
export function cerrarEdicionGuardada(estado,mes,edicion){
 if(!edicion||estado.pantalla!=='presupuesto'||estado.mes!==mes||estado.edicionReal!==edicion)return false;
 estado.edicionReal=null;
 return true;
}
