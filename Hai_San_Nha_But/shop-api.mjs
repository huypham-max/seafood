const adminSessionKey='nha-but-admin-session';
let activeToken='';
try{activeToken=sessionStorage.getItem(adminSessionKey)??''}catch{}

export function setAdminSession(token=''){
  activeToken=token;
  try{
    if(token)sessionStorage.setItem(adminSessionKey,token);
    else sessionStorage.removeItem(adminSessionKey);
  }catch{}
}
async function request(path,options){
  const requestHeaders=new Headers(options.headers);
  const admin=path.startsWith('admin/')&&path!=='admin/login';
  const token=admin?activeToken:'';
  if(token)requestHeaders.set('X-Shop-Session',token);
  const response=await fetch('/api/'+path,{...options,headers:requestHeaders});
  if(response.status===401&&admin&&token===activeToken){
    setAdminSession();
    window.dispatchEvent(new Event('shop-admin-expired'));
  }
  return response;
}
export async function api(path,options={}){
  const response=await request(path,options);
  if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('Máy chủ hiện chưa sẵn sàng.');
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Vui lòng thử lại.');
  return data;
}
export async function adminPhoto(path,signal){
  const response=await request(path,{signal});
  if(!response.ok||!response.headers.get('Content-Type')?.startsWith('image/')){
    throw new Error('Chưa tải được ảnh đơn hàng.');
  }
  return response.blob();
}
export const body=(data,method='POST')=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
export const fold=(value)=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
export function photoSrc(config,slot){
  const version=config.photos?.[slot];
  return version?'/api/photos/'+slot+'?v='+encodeURIComponent(version):undefined;
}
