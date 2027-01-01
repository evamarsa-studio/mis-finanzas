// El nombre de la clave interna no se modifica al cambiar el título de una carpeta.
export const nombreGrupo=g=>g?.nombre_visible||g?.nombre||'';
export const claveGrupo=(tipo,grupo)=>JSON.stringify([tipo,grupo]);
export const mapaGrupos=datos=>new Map((datos.grupos_partidas||[]).map(g=>[claveGrupo(g.tipo,g.nombre),nombreGrupo(g)]));
export const etiquetaGrupo=(datos,tipo,grupo)=>mapaGrupos(datos).get(claveGrupo(tipo,grupo))||grupo;
