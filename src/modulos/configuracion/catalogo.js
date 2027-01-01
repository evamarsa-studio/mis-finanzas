import {esc} from '../../utilidades/formato.js';
import {nombreGrupo,claveGrupo,vigenciaPeriodo,vigentePartidaEjercicio} from '../../utilidades/clasificacion.js';
import {icon} from '../../componentes/iconos.js';

// Una única jerarquía: tipo contable → grupo → subgrupo opcional → partida.
export function vistaCatalogo(datos,cerradas=new Set(),anio=null,mostrarFuera=false){
 const grupos=datos.grupos_partidas||[],subtipos=datos.subtipos_partidas||[],partidas=datos.partidas||[];
 const vigente=(...nodos)=>!anio||vigenciaPeriodo(nodos,anio+'-01-01',anio+'-12-31');
 const orden=(a,b)=>Number(a.orden??0)-Number(b.orden??0)||a.nombre.localeCompare(b.nombre,'es');
 const boton=(accion,atributos,label,ico='pencil')=>'<button type="button" class="arbol-icono" data-action="'+accion+'" '+atributos+' aria-label="'+esc(label)+'" title="'+esc(label)+'">'+icon(ico)+'</button>';
 const crear=(accion,atributos,label,accessible=label)=>'<button type="button" class="arbol-crear" data-action="'+accion+'" '+atributos+' aria-label="'+esc(accessible)+'">'+icon('plus')+esc(label)+'</button>';
 const attrs=(tipo,grupo,subtipo='')=>'data-tipo="'+esc(tipo)+'" data-grupo="'+esc(grupo)+'"'+(subtipo?' data-subtipo="'+esc(subtipo)+'"':'');
 const hoja=p=>'<div class="arbol-hoja'+(!vigentePartidaEjercicio(datos,p,anio)?' arbol-inactivo':'')+'">'+icon('file')+'<span class="arbol-nombre">'+esc(p.nombre)+(!vigentePartidaEjercicio(datos,p,anio)?'<small class="arbol-estado">Fuera de vigencia</small>':'')+'</span>'+boton('editar-partida','data-id="'+esc(p.id)+'"','Editar '+p.nombre)+'</div>';
 const carpeta=(clave,titulo,contenido,edicion,nivel,inactiva=false)=>'<div class="arbol-nodo arbol-'+nivel+(inactiva?' arbol-inactivo':'')+'"><details data-carpeta="'+esc(clave)+'" '+(cerradas.has(clave)?'':'open')+'><summary>'+icon('chevron')+icon('folder')+'<span class="arbol-nombre">'+esc(titulo)+(inactiva?'<small class="arbol-estado">Fuera de vigencia</small>':'')+'</span></summary><div class="arbol-hijos">'+contenido+'</div></details><div class="arbol-edicion">'+edicion+'</div></div>';
 return '<div class="arbol-partidas">'+[['ingreso','Ingresos'],['gasto','Gastos']].map(([tipo,titulo])=>{
  const filas=grupos.filter(g=>g.tipo===tipo&&(mostrarFuera||vigente(g))).sort((a,b)=>{
    const ordenBase=g=>({'Ingresos':0,'Ingresos para ahorro':1,'Deuda':0,'Fijos':1,'Disfrute':2,'Variables':3,'Extraordinarios':4})[g.nombre]??5;
    return ordenBase(a)-ordenBase(b)||nombreGrupo(a).localeCompare(nombreGrupo(b),'es');
  });
  const cuerpo=filas.map(g=>{
   const lista=subtipos.filter(s=>s.tipo===tipo&&s.grupo===g.nombre&&(mostrarFuera||vigente(g,s))).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
   const miembros=partidas.filter(p=>p.tipo===tipo&&p.grupo===g.nombre&&(mostrarFuera||vigentePartidaEjercicio(datos,p,anio))).sort(orden);
   const conocidos=new Set(lista.map(s=>s.id));
   const sueltas=miembros.filter(p=>!conocidos.has(p.id_subtipo)).map(hoja).join('');
   const subcarpetas=lista.map(s=>carpeta('sub:'+s.id,s.nombre,
    miembros.filter(p=>p.id_subtipo===s.id).map(hoja).join('')+(s.activa===false?'':crear('editar-partida',attrs(tipo,g.nombre,s.id),'Partida','Nueva partida en '+s.nombre)),
    boton('editar-subtipo','data-id="'+esc(s.id)+'"','Editar subgrupo '+s.nombre),'subgrupo',!vigente(g,s))).join('');
   const acciones='<div class="arbol-acciones">'+crear('editar-partida',attrs(tipo,g.nombre),'Partida','Nueva partida en '+nombreGrupo(g))+crear('nuevo-subtipo',attrs(tipo,g.nombre),'Subgrupo','Nuevo subgrupo en '+nombreGrupo(g))+'</div>';
   return carpeta('grupo:'+claveGrupo(tipo,g.nombre),nombreGrupo(g),sueltas+subcarpetas+acciones,
    boton('editar-grupo',attrs(tipo,g.nombre),'Editar grupo '+nombreGrupo(g)),'grupo',!vigente(g));
  }).join('');
  return '<section class="arbol-raiz" aria-label="'+titulo+'"><div class="arbol-raiz-titulo">'+icon('folder')+'<h3>'+titulo+'</h3>'+crear('nuevo-grupo','data-tipo="'+tipo+'"','Grupo','Nuevo grupo de '+titulo.toLowerCase())+'</div><div class="arbol-ramas">'+(cuerpo||'<p class="muted small arbol-vacio">Sin grupos</p>')+'</div></section>';
 }).join('')+'</div>';
}
