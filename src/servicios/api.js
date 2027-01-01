import { API_URL, API_KEY } from './config.js';
const KEY='mis-finanzas-session-v1';
let session=null;
try { session=JSON.parse(localStorage.getItem(KEY)||'null'); } catch {}
const save=s=>{session=s; if(s)localStorage.setItem(KEY,JSON.stringify(s));else localStorage.removeItem(KEY);};
export const getSession=()=>session;
async function request(path,{method='GET',body,token,headers={}}={}){
 const response=await fetch(API_URL+path,{method,headers:{apikey:API_KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const raw=await response.text();let data=null;try{data=raw?JSON.parse(raw):null;}catch{data=raw;}
 if(!response.ok){const error=new Error(data?.msg||data?.message||data?.error_description||data?.error||('HTTP '+response.status));error.status=response.status;throw error;}
 return data;
}
function normalize(s){return {...s,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600)};}
export async function login(email,password){const s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});save(normalize(s));return session;}
let refreshPromise;
async function token(){
 if(!session)throw new Error('Inicia sesión para continuar.');
 if(session.expires_at>Date.now()/1000+60)return session.access_token;
 if(!refreshPromise)refreshPromise=request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}}).then(s=>{save(normalize(s));return session.access_token;}).catch(err=>{if(err.status===400||err.status===401)save(null);throw err;}).finally(()=>{refreshPromise=null;});
 return refreshPromise;
}
export async function logout(){try{if(session)await request('/auth/v1/logout',{method:'POST',token:await token()});}finally{save(null);}}
export async function api(table,{method='GET',query='',body,prefer}={}){
 const access=await token();return request('/rest/v1/'+table+(query?'?'+query:''),{method,body,token:access,headers:prefer?{Prefer:prefer}:{}});
}
// Carga de tablas y vistas con paginación determinista.
const consultas={
 cuentas:'id.asc',partidas:'orden.asc,id.asc',ejercicios:'anio.asc',grupos_partidas:'tipo.asc,nombre.asc',subtipos_partidas:'tipo.asc,grupo.asc,nombre.asc,id.asc',
 presupuesto_base:'ejercicio.asc,id_partida.asc',presupuesto_mensual:'mes.asc,id_partida.asc',presupuesto_traspasos_mensual:'mes.asc,tipo.asc',
 movimientos:'fecha.asc,id.asc',cierres_mensuales:'mes.asc',
 vista_control_mensual:'mes.asc,id_partida.asc',vista_resumen_mensual:'mes.asc',
 vista_saldos_mensuales:'mes.asc,id_cuenta.asc',vista_saldos_cuentas:'id.asc'
};
export async function loadData(){
 const nombres=Object.keys(consultas);
 const datos=await Promise.all(nombres.map(async nombre=>{
  let filas=[],offset=0;
  while(true){const pagina=await api(nombre,{query:'select=*&order='+consultas[nombre]+'&limit=1000&offset='+offset});filas.push(...pagina);if(pagina.length<1000)break;offset+=1000;}
  return filas;
 }));
 return Object.fromEntries(nombres.map((n,i)=>[n,datos[i]]));
}
export const insert=(table,body)=>api(table,{method:'POST',body,prefer:'return=representation'});
export const update=(table,id,body)=>api(table,{method:'PATCH',query:'id=eq.'+encodeURIComponent(id),body,prefer:'return=representation'});
export const remove=(table,id)=>api(table,{method:'DELETE',query:'id=eq.'+encodeURIComponent(id)});
export const upsert=(table,body,conflict)=>api(table,{method:'POST',query:'on_conflict='+encodeURIComponent(conflict),body,prefer:'resolution=merge-duplicates,return=representation'});
export const rpc=(name,body)=>api('rpc/'+name,{method:'POST',body});
