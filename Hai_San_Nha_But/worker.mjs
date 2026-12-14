import {products, available, defaults, quote, bands, isShopPage, isPhotoSlot, maxPhotoSize, maxOrderPhotos, categories, orderStatuses, isDashboardPage} from './model.mjs';
import {assets} from './assets.mjs';

const json=(body,status=200,extraHeaders={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...extraHeaders}});
const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'};
async function settings(db){
  const row=await db.prepare('SELECT data FROM shop WHERE id=1').first();
  return {...defaults,...(row?JSON.parse(row.data):{})};
}
async function photoVersions(db){
  const {results}=await db.prepare('SELECT slot,version FROM photos').all();
  return Object.fromEntries(results.map(({slot,version})=>[slot,version]));
}
async function parse(request){
  const body=await request.text();
  if(body.length>32000) throw new Error('Yêu cầu quá dài.');
  return JSON.parse(body);
}
const short=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const secureUrl=(value)=>{try{const url=new URL(value);return url.protocol==='https:'?url.href:''}catch{return ''}};
const adminUsername='nha-but';
const sessionCookie='__Host-nha-but-admin';
const sessionLifetime=8*60*60;
const digest=(value)=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
const hex=(value)=>Array.from(new Uint8Array(value),byte=>byte.toString(16).padStart(2,'0')).join('');
const randomHex=(size)=>hex(crypto.getRandomValues(new Uint8Array(size)));
function equalDigest(a,b){
  if(a.length!==b.length)return false;
  let difference=0;
  for(let i=0;i<a.length;i++)difference|=a.charCodeAt(i)^b.charCodeAt(i);
  return difference===0;
}
function adminAccount(db){
  return db.prepare('SELECT username,salt,password_hash FROM admin_account WHERE id=1').first();
}
async function passwordHash(password,salt){
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations:100000},key,256));
}
async function validPassword(password,account,env){
  if(typeof password!=='string'||!password||password.length>256)return false;
  if(account)return equalDigest(await passwordHash(password,account.salt),account.password_hash);
  if(!env.SHOP_ADMIN_KEY)return false;
  const [entered,stored]=await Promise.all([digest(password),digest(env.SHOP_ADMIN_KEY)]);
  return equalDigest(hex(entered),hex(stored));
}
const cookie=(value,age)=>sessionCookie+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
async function tokenHash(token,account,env){
  const seed=account?.salt??env.SHOP_ADMIN_KEY;
  return seed?hex(await digest(seed+':'+token)):null;
}
async function currentSessionHash(request,env){
  const token=request.headers.get('X-Shop-Session')
    ??request.headers.get('Cookie')?.split(';').map(part=>part.trim()).find(part=>part.startsWith(sessionCookie+'='))?.slice(sessionCookie.length+1);
  if(!token||!(/^[a-f0-9]{64}$/).test(token))return null;
  return tokenHash(token,await adminAccount(env.DB),env);
}
async function authorized(request,env){
  const hash=await currentSessionHash(request,env);
  if(!hash)return false;
  return Boolean(await env.DB.prepare('SELECT 1 FROM admin_sessions WHERE token_hash=? AND expires>?').bind(hash,Date.now()).first());
}
async function login(request,env){
  const details=await parse(request);
  const {username,password,sessionTransport}=details??{};
  const account=await adminAccount(env.DB);
  if(typeof username!=='string'||username.trim().toLowerCase()!==(account?.username??adminUsername)||!await validPassword(password,account,env)){
    return json({error:'Tên tài khoản hoặc mật khẩu không đúng.'},401);
  }
  const token=randomHex(32);
  const hash=await tokenHash(token,account,env);
  const now=Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM admin_sessions WHERE expires<=?').bind(now),
    env.DB.prepare('INSERT INTO admin_sessions(token_hash,expires) VALUES(?,?)').bind(hash,now+sessionLifetime*1000)
  ]);
  if(sessionTransport==='header'){
    return json({signedIn:true,sessionToken:token},200,{'Set-Cookie':cookie('',0)});
  }
  return json({signedIn:true},200,{'Set-Cookie':cookie(token,sessionLifetime)});
}
async function updateAccount(request,env){
  const {username,currentPassword,newPassword}=await parse(request)??{};
  const name=typeof username==='string'?username.trim().toLowerCase():'';
  if(!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(name))return json({error:'Tên tài khoản cần 3–30 ký tự, gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.'},400);
  if(typeof newPassword!=='string'||(newPassword&&(newPassword.length<8||newPassword.length>256)))return json({error:'Mật khẩu mới cần từ 8 đến 256 ký tự.'},400);
  const account=await adminAccount(env.DB);
  if(!await validPassword(currentPassword,account,env))return json({error:'Mật khẩu hiện tại không đúng.'},400);
  if(name===(account?.username??adminUsername)&&!newPassword)return json({changed:false});
  const salt=randomHex(16);
  const hash=await passwordHash(newPassword||currentPassword,salt);
  const update=account
    ?env.DB.prepare('UPDATE admin_account SET username=?,salt=?,password_hash=? WHERE id=1 AND salt=?').bind(name,salt,hash,account.salt)
    :env.DB.prepare('INSERT OR IGNORE INTO admin_account(id,username,salt,password_hash) VALUES(1,?,?,?)').bind(name,salt,hash);
  const result=await update.run();
  if(!result.meta.changes)return json({error:'Tài khoản vừa thay đổi. Hãy đăng nhập lại.'},409);
  return json({changed:true},200,{'Set-Cookie':cookie('',0)});
}
async function readPhoto(request){
  if(request.headers.get('Content-Type')!=='image/jpeg')return json({error:'Ảnh cần được chuyển sang JPG.'},415);
  if(Number(request.headers.get('Content-Length'))>maxPhotoSize)return json({error:'Ảnh vượt quá dung lượng cho phép.'},413);
  const reader=request.body?.getReader();
  if(!reader)return json({error:'Chưa có ảnh.'},400);
  const buffer=new Uint8Array(maxPhotoSize);
  let length=0;
  for(let part=await reader.read();!part.done;part=await reader.read()){
    if(length+part.value.byteLength>maxPhotoSize){
      await reader.cancel();
      return json({error:'Ảnh vượt quá dung lượng cho phép.'},413);
    }
    buffer.set(part.value,length);
    length+=part.value.byteLength;
  }
  if(length<4||buffer[0]!==255||buffer[1]!==216||buffer[length-2]!==255||buffer[length-1]!==217)return json({error:'Ảnh JPG không hợp lệ.'},400);
  return buffer.slice(0,length).buffer;
}
async function orderPhotos(request,db,orderId,photoId){
  const method=request.method;
  if(photoId){
    if(method==='DELETE'){
      const result=await db.prepare('DELETE FROM order_photos WHERE order_id=? AND id=?').bind(orderId,photoId).run();
      return result.meta.changes?json({ok:true}):json({error:'Không tìm thấy ảnh.'},404);
    }
    if(method==='GET'||method==='HEAD'){
      const row=await db.prepare('SELECT image FROM order_photos WHERE order_id=? AND id=?').bind(orderId,photoId).first();
      if(!row)return json({error:'Không tìm thấy ảnh.'},404);
      const image=new Uint8Array(row.image);
      return new Response(method==='HEAD'?null:image,{headers:{...headers,'Content-Type':'image/jpeg','Cache-Control':'private, no-store','Content-Length':String(image.length)}});
    }
  }else{
    if(!await db.prepare('SELECT id FROM orders WHERE id=?').bind(orderId).first())return json({error:'Không tìm thấy đơn hàng.'},404);
    if(method==='GET'){
      const {results}=await db.prepare('SELECT id,created_at FROM order_photos WHERE order_id=? ORDER BY created_at,id').bind(orderId).all();
      return json({photos:results});
    }
    if(method==='POST'){
      const image=await readPhoto(request);
      if(image instanceof Response)return image;
      const id=crypto.randomUUID();
      const created_at=Date.now();
      const result=await db.prepare('INSERT INTO order_photos(id,order_id,created_at,image) SELECT ?,?,?,? WHERE (SELECT count(*) FROM order_photos WHERE order_id=?)<?')
        .bind(id,orderId,created_at,image,orderId,maxOrderPhotos).run();
      if(!result.meta.changes)return json({error:'Mỗi đơn có thể lưu tối đa '+maxOrderPhotos+' ảnh.'},409);
      return json({id,created_at},201);
    }
  }
  return json({error:'Phương thức không được hỗ trợ.'},405);
}
async function productRows(db,config){
  const {results}=await db.prepare('SELECT id,name,category,price,available,archived FROM catalog_items ORDER BY id').all();
  const managed=new Map(results.map(row=>[row.id,{
    ...row,daily:row.category===5,available:Boolean(row.available),managedAvailability:Boolean(row.available),archived:Boolean(row.archived)
  }]));
  const initial=products.map(item=>managed.get(item.id)??{...item,price:config.prices?.[item.id]??item.price,available:available(item,config),archived:false});
  return [...initial,...results.filter(row=>row.id>=1000).map(row=>managed.get(row.id))];
}
async function adminCatalog(db){
  return productRows(db,await settings(db));
}
async function storefront(db){
  const config=await settings(db);
  return {...config,catalog:(await productRows(db,config)).filter(item=>!item.archived)};
}
async function readItem(request){
  const input=await parse(request);
  const name=short(input?.name,100);
  if(!name||!Number.isInteger(input.category)||!categories[input.category]||!Number.isSafeInteger(input.price)||input.price<1||input.price>20000000)return null;
  return {id:input.id,name,category:input.category,price:input.price,available:input.available===true,archived:input.archived===true};
}
const customerRows=`WITH base AS (
  SELECT id, data, expires, status, json_extract(data,'$.customer.name') AS name,
  json_extract(data,'$.customer.address') AS address,
  replace(replace(replace(replace(json_extract(data,'$.customer.phone'),'+',''),' ',''),'.',''),'-','') AS digits
  FROM orders
), normalized AS (
  SELECT *, CASE WHEN length(digits)=11 AND substr(digits,1,2)='84' THEN '0'||substr(digits,3) ELSE digits END AS phone
  FROM base
)`;
const dashboardPageSize=25;
function pageOffset(params){
  const page=Number(params.get('page'));
  return Number.isSafeInteger(page)&&page>1?Math.min(page-1,100000)*dashboardPageSize:0;
}
function searchTerm(params){
  return short(params.get('q'),100);
}
async function listOrders(db,params){
  const search=searchTerm(params);
  const status=params.get('status')??'';
  const phone=params.get('phone')??'';
  const {results}=await db.prepare(customerRows+`
    SELECT id,data,expires,status FROM normalized WHERE
    (?='' OR status=?) AND (?='' OR phone=?) AND
    (?='' OR instr(lower(id),lower(?))>0 OR instr(lower(name),lower(?))>0 OR instr(phone,?)>0)
    ORDER BY expires DESC,id DESC LIMIT ? OFFSET ?
  `).bind(status,status,phone,phone,search,search,search,search,dashboardPageSize+1,pageOffset(params)).all();
  const rows=results.slice(0,dashboardPageSize).map(row=>({id:row.id,expires:row.expires,status:row.status,...JSON.parse(row.data)}));
  return {rows,more:results.length>dashboardPageSize};
}
async function listCustomers(db,params){
  const search=searchTerm(params);
  const {results}=await db.prepare(customerRows+`, ranked AS (
    SELECT phone,name,address,expires,
      row_number() OVER (PARTITION BY phone ORDER BY expires DESC,id DESC) AS rank,
      count(*) OVER (PARTITION BY phone) AS orders
    FROM normalized WHERE phone!=''
  )
  SELECT ranked.phone,name,address,expires,orders,coalesce(note,'') AS note
  FROM ranked LEFT JOIN customer_notes ON customer_notes.phone=ranked.phone
  WHERE rank=1 AND (?='' OR instr(lower(name),lower(?))>0 OR instr(ranked.phone,?)>0)
  ORDER BY expires DESC,ranked.phone LIMIT ? OFFSET ?
  `).bind(search,search,search,dashboardPageSize+1,pageOffset(params)).all();
  return {rows:results.slice(0,dashboardPageSize),more:results.length>dashboardPageSize};
}
export default {async fetch(request,env){
  const url=new URL(request.url);
  const path=url.pathname.replace(/\/+$/, '')||'/';
  const method=request.method;
  if(!path.startsWith('/api/')){
    const asset=assets[path]??(isDashboardPage(path)||isShopPage(path)?assets['/']:null);
    if(!asset)return new Response('Không tìm thấy',{status:404,headers});
    if(!['GET','HEAD'].includes(method))return new Response(null,{status:405,headers});
    const [type,data]=asset;
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const responseHeaders={...headers,'Content-Type':type,'Cache-Control':type.startsWith('text/html')?'no-cache':'public, max-age=3600'};
    if(type==='video/mp4'){
      responseHeaders['Accept-Ranges']='bytes';
      const range=request.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/);
      if(range&&(range[1]||range[2])){
        const start=range[1]?Number(range[1]):Math.max(0,bytes.length-Number(range[2]));
        const end=range[1]&&range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;
        if(start>end||start>=bytes.length)return new Response(null,{status:416,headers:{...responseHeaders,'Content-Range':`bytes */${bytes.length}`}});
        return new Response(method==='HEAD'?null:bytes.slice(start,end+1),{status:206,headers:{...responseHeaders,'Content-Range':`bytes ${start}-${end}/${bytes.length}`,'Content-Length':String(end-start+1)}});
      }
    }
    return new Response(method==='HEAD'?null:bytes,{headers:{...responseHeaders,'Content-Length':String(bytes.length)}});
  }

  try{
    if(path==='/api/shop'&&method==='GET'){
      const [config,photos]=await Promise.all([
        storefront(env.DB),
        photoVersions(env.DB)
      ]);
      return json({...config,photos});
    }
    if(path.startsWith('/api/photos/')&&['GET','HEAD'].includes(method)){
      const slot=path.slice('/api/photos/'.length);
      if(!isPhotoSlot(slot))return json({error:'Không tìm thấy ảnh.'},404);
      const row=await env.DB.prepare('SELECT image FROM photos WHERE slot=?').bind(slot).first();
      if(!row)return json({error:'Không tìm thấy ảnh.'},404);
      const bytes=new Uint8Array(row.image);
      return new Response(method==='HEAD'?null:bytes,{
        headers:{...headers,'Content-Type':'image/jpeg','Content-Length':String(bytes.length),'Cache-Control':'private, no-cache'}
      });
    }
    if(path==='/api/orders'&&method==='POST'){
      const {id,lines,zone,code,customer}=await parse(request);
      if(typeof id!=='string'||!/^NB-[0-9A-F]{16}$/.test(id)||!Array.isArray(lines)||!lines.length||lines.length>50||!Number.isInteger(zone)||!bands[zone])return json({error:'Đơn hàng chưa hợp lệ.'},400);
      const config=await storefront(env.DB);
      if(!config.accepting)return json({error:'Cửa hàng đang ở chế độ trải nghiệm.'},403);
      const cached=await env.DB.prepare('SELECT data, expires FROM orders WHERE id=?').bind(id).first();
      if(cached)return json({id,expires:cached.expires,totals:JSON.parse(cached.data).totals});
      const valid=lines.every(line=>{
        const product=config.catalog.find(item=>item.id===line?.id);
        return product&&available(product,config)&&Number.isInteger(line.kg*2)&&line.kg>=.5&&line.kg<=30&&Number.isInteger(line.size)&&line.size>=0&&line.size<3&&Number.isInteger(line.pack)&&line.pack>=0&&line.pack<3;
      });
      if(!valid)return json({error:'Có món đã hết hoặc tùy chọn chưa hợp lệ. Vui lòng kiểm tra giỏ hàng.'},400);
      const cleanCustomer={name:short(customer?.name,100),phone:short(customer?.phone,20),address:short(customer?.address,250),note:short(customer?.note,500)};
      if(!cleanCustomer.name||(!/^\+?[0-9 .-]{9,17}$/.test(cleanCustomer.phone)||cleanCustomer.phone.replace(/\D/g,'').length<9)||!cleanCustomer.address)return json({error:'Vui lòng kiểm tra họ tên, số điện thoại và địa chỉ.'},400);
      const totals=quote(lines,zone,short(code,30),config);
      const expires=Date.now()+600000;
      const purchased=lines.map(({id,kg,size,pack})=>({id,kg,size,pack,name:config.catalog.find(item=>item.id===id).name}));
      const data=JSON.stringify({lines:purchased,zone,customer:cleanCustomer,totals});
      await env.DB.prepare('INSERT OR IGNORE INTO orders(id,data,expires) VALUES(?,?,?)').bind(id,data,expires).run();
      const stored=await env.DB.prepare('SELECT data, expires FROM orders WHERE id=?').bind(id).first();
      return json({id,expires:stored.expires,totals:JSON.parse(stored.data).totals},201);
    }
    if(path.startsWith('/api/admin/')){
      const fetchSite=request.headers.get('Sec-Fetch-Site');
      if(!['GET','HEAD'].includes(method)&&fetchSite&&fetchSite!=='same-origin'){
        return json({error:'Yêu cầu phải gửi từ trang quản lý.'},403);
      }
      if(path==='/api/admin/login'&&method==='POST')return await login(request,env);
      if(path==='/api/admin/session'&&method==='GET')return json({signedIn:await authorized(request,env)});
      if(path==='/api/admin/logout'&&method==='POST'){
        const hash=await currentSessionHash(request,env);
        if(hash)await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash=?').bind(hash).run();
        return json({signedIn:false},200,{'Set-Cookie':cookie('',0)});
      }
      if(!await authorized(request,env))return json({error:'Phiên quản lý đã hết. Vui lòng đăng nhập lại.'},401);
      if(path==='/api/admin/account'&&method==='GET')return json({username:(await adminAccount(env.DB))?.username??adminUsername});
      if(path==='/api/admin/account'&&method==='PUT')return await updateAccount(request,env);
      const orderPhotoPath=path.match(/^\/api\/admin\/orders\/(NB-[0-9A-F]{16})\/photos(?:\/([a-f0-9-]{36}))?$/);
      if(orderPhotoPath)return await orderPhotos(request,env.DB,orderPhotoPath[1],orderPhotoPath[2]);
      if(path.startsWith('/api/admin/photos/')){
        const slot=path.slice('/api/admin/photos/'.length);
        if(!isPhotoSlot(slot))return json({error:'Vị trí ảnh không hợp lệ.'},404);
        if(slot.startsWith('mon-')){
          const id=Number(slot.slice(4));
          if(!products.some(item=>item.id===id)&&!await env.DB.prepare('SELECT id FROM catalog_items WHERE id=?').bind(id).first())return json({error:'Không tìm thấy sản phẩm.'},404);
        }
        if(method==='DELETE'){
          await env.DB.prepare('DELETE FROM photos WHERE slot=?').bind(slot).run();
          return json({ok:true});
        }
        if(method==='PUT'){
          const image=await readPhoto(request);
          if(image instanceof Response)return image;
          const version=crypto.randomUUID();
          await env.DB.prepare('INSERT INTO photos(slot,version,image) VALUES(?,?,?) ON CONFLICT(slot) DO UPDATE SET version=excluded.version,image=excluded.image')
            .bind(slot,version,image).run();
          return json({version});
        }
      }
      if(path==='/api/admin/settings'&&method==='GET'){
        const [config,photos]=await Promise.all([
          settings(env.DB),photoVersions(env.DB)
        ]);
        return json({...config,catalog:await productRows(env.DB,config),photos});
      }
      if(path==='/api/admin/catalog'&&method==='GET')return json(await adminCatalog(env.DB));
      if(path==='/api/admin/catalog'&&method==='POST'){
        const item=await readItem(request);
        if(!item)return json({error:'Kiểm tra tên, nhóm và giá bán của món.'},400);
        const created=await env.DB.prepare(
          'INSERT INTO catalog_items(id,name,category,price,available,archived) SELECT max(coalesce(max(id),999),999)+1,?,?,?,?,0 FROM catalog_items RETURNING id'
        ).bind(item.name,item.category,item.price,Number(item.available)).first();
        return json({...item,id:created.id,archived:false},201);
      }
      if(path==='/api/admin/catalog'&&method==='PUT'){
        const item=await readItem(request);
        if(!item||!Number.isSafeInteger(item.id))return json({error:'Kiểm tra tên, nhóm và giá bán của món.'},400);
        if(!products.some(product=>product.id===item.id)&&!await env.DB.prepare('SELECT id FROM catalog_items WHERE id=?').bind(item.id).first())return json({error:'Không tìm thấy sản phẩm.'},404);
        await env.DB.prepare(
          'INSERT INTO catalog_items(id,name,category,price,available,archived) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,category=excluded.category,price=excluded.price,available=excluded.available,archived=excluded.archived'
        ).bind(item.id,item.name,item.category,item.price,Number(item.available),Number(item.archived)).run();
        return json(item);
      }
      if(path==='/api/admin/orders'&&method==='GET'){
        const [orders,photos]=await Promise.all([listOrders(env.DB,url.searchParams),photoVersions(env.DB)]);
        return json({...orders,photos});
      }
      if(path==='/api/admin/customers'&&method==='GET')return json(await listCustomers(env.DB,url.searchParams));
      if(path==='/api/admin/customers'&&method==='PUT'){
        const {phone,note}=await parse(request);
        if(typeof phone!=='string'||!/^\d{1,17}$/.test(phone))return json({error:'Số điện thoại không hợp lệ.'},400);
        const known=await env.DB.prepare(customerRows+' SELECT id FROM normalized WHERE phone=? LIMIT 1').bind(phone).first();
        if(!known)return json({error:'Không tìm thấy khách hàng.'},404);
        await env.DB.prepare('INSERT INTO customer_notes(phone,note) VALUES(?,?) ON CONFLICT(phone) DO UPDATE SET note=excluded.note').bind(phone,short(note,1500)).run();
        return json({ok:true});
      }
      if(path==='/api/admin/summary'&&method==='GET'){
        const [items,orders,customers]=await Promise.all([
          adminCatalog(env.DB),
          env.DB.prepare("SELECT count(*) AS total, count(CASE WHEN status='Chờ cọc' AND expires>? THEN 1 END) AS pending FROM orders").bind(Date.now()).first(),
          env.DB.prepare(customerRows+" SELECT count(DISTINCT phone) AS total FROM normalized WHERE phone!=''").first()
        ]);
        return json({products:items.filter(item=>!item.archived).length,orders:orders.total,pending:orders.pending,customers:customers.total});
      }
      if(path==='/api/admin/orders'&&method==='PATCH'){
        const {id,status}=await parse(request);
        if(!orderStatuses.includes(status))return json({error:'Trạng thái không hợp lệ.'},400);
        const result=await env.DB.prepare('UPDATE orders SET status=? WHERE id=?').bind(status,id).run();
        return result.meta.changes?json({ok:true}):json({error:'Không tìm thấy đơn.'},404);
      }
      if(path==='/api/admin/shop'&&method==='PUT'){
        const input=await parse(request);
        const config={daily:{},prices:{},shipping:{},accepting:input.accepting===true};
        for(const {id} of products){
          const price=input.prices?.[id];
          if(Number.isSafeInteger(price)&&price>0&&price<=20000000)config.prices[id]=price;
        }
        for(let i=0;i<bands.length;i++){
          const fee=input.shipping?.[i];
          if(Number.isSafeInteger(fee)&&fee>=0&&fee<=2000000)config.shipping[i]=fee;
        }
        for(const product of products.filter(item=>item.daily))config.daily[product.id]=input.daily?.[product.id]===true;
        for(const name of ['video','facebook','fanpage','instagram'])config[name]=secureUrl(short(input[name],500));
        config.phone=short(input.phone,30);config.address=short(input.address,250);
        await env.DB.prepare('INSERT INTO shop(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').bind(JSON.stringify(config)).run();
        return json(config);
      }
    }
    return json({error:'Không tìm thấy yêu cầu.'},404);
  }catch(error){
    console.error(error instanceof SyntaxError?'Invalid JSON request':error.name);
    return json({error:'Chưa xử lý được yêu cầu. Vui lòng thử lại.'},error instanceof SyntaxError?400:503);
  }
}};
