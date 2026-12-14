import React,{useEffect,useState} from 'react';
import {LayoutDashboard,Package,ClipboardList,Users,Settings,Plus,Search,LogOut,UserRoundCog} from 'lucide-react';
import {bands,catalogItems,categories,dashboardPages,isDashboardPage,maxPhotoSize,maxOrderPhotos,money,orderStatuses,packs,photoKey,products,sizes} from './model.mjs';
import {adminPhoto,api,body,fold,photoSrc,setAdminSession} from './shop-api.mjs';
import {productPhoto} from './seafood-photos.mjs';
import OrderThumbnail from './order-thumbnail.jsx';

const dashboardIcons=[LayoutDashboard,Package,ClipboardList,Users,Settings,UserRoundCog];
const date=(value)=>new Date(value).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});

function useAdminData(path){
  const [revision,reload]=useState(0);
  const [state,setState]=useState({data:null,error:''});
  useEffect(()=>{
    const controller=new AbortController();
    setState({data:null,error:''});
    api('admin/'+path,{signal:controller.signal})
      .then(data=>{if(!controller.signal.aborted)setState({data,error:''})})
      .catch(error=>{if(!controller.signal.aborted)setState({data:null,error:error.message})});
    return ()=>controller.abort();
  },[path,revision]);
  return {...state,refresh:()=>reload(value=>value+1)};
}
function DataState({error,data,refresh,children}){
  if(error)return <div className="dashboard-panel"><p className="error" role="alert">{error}</p><button className="button secondary" onClick={refresh}>Thử lại</button></div>;
  if(!data)return <p className="dashboard-panel" role="status">Đang tải…</p>;
  return children(data);
}
function SearchField({label,query,onSearch}){
  return <form className="dashboard-search" onSubmit={event=>{event.preventDefault();onSearch(new FormData(event.currentTarget).get('q').trim())}}>
    <label className="search"><Search size={18}/><input name="q" type="search" defaultValue={query} placeholder={label} aria-label={label} maxLength={100}/></label>
    <button className="button secondary">Tìm</button>
  </form>;
}
function Pagination({page,more,onChange}){
  if(page===1&&!more)return null;
  return <div className="dashboard-pagination"><button className="button secondary" disabled={page===1} onClick={()=>onChange(page-1)}>Trang trước</button><span>Trang {page}</span><button className="button secondary" disabled={!more} onClick={()=>onChange(page+1)}>Trang sau</button></div>;
}
function Summary({navigate}){
  const result=useAdminData('summary');
  return <DataState {...result}>{summary=><div className="dashboard-metrics">{[
    [Package,'Sản phẩm hiển thị',summary.products,'/quan-ly/san-pham'],
    [ClipboardList,'Tổng đơn hàng',summary.orders,'/quan-ly/don-hang'],
    [ClipboardList,'Đơn đang chờ cọc',summary.pending,'/quan-ly/don-hang'],
    [Users,'Khách hàng',summary.customers,'/quan-ly/khach-hang']
  ].map(([Icon,title,count,href])=><a className="dashboard-metric" key={title} href={href} onClick={event=>navigate(event,href)}><Icon size={21}/><span>{title}</span><strong>{count}</strong></a>)}</div>}</DataState>;
}
function Inventory(){
  const result=useAdminData('catalog');
  const [editor,setEditor]=useState(null),[query,setQuery]=useState(''),[filter,setFilter]=useState('all');
  const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function save(item,method){
    setBusy(true);setMessage('');setError('');
    try{
      await api('admin/catalog',body(item,method));
      setEditor(null);
      setMessage(method==='POST'?'Đã thêm sản phẩm.':'Đã cập nhật sản phẩm.');
      result.refresh();
    }catch(err){setError(err.message)}finally{setBusy(false)}
  }
  function edit(item){
    setEditor(item);
    setMessage('');setError('');
  }
  return <>
    <div className="dashboard-toolbar"><SearchField label="Tìm tên sản phẩm" query={query} onSearch={setQuery}/>
      <select aria-label="Trạng thái sản phẩm" value={filter} onChange={event=>setFilter(event.target.value)}><option value="all">Tất cả sản phẩm</option><option value="live">Đang bán</option><option value="sold">Tạm hết</option><option value="hidden">Đã ẩn</option></select>
      <button className="button primary" onClick={()=>edit({name:'',price:'',category:0,available:true,archived:false})}><Plus size={18}/> Thêm sản phẩm</button>
    </div>
    {message&&<p className="hint" role="status">{message}</p>}{error&&<p className="error" role="alert">{error}</p>}
    {editor&&<form className="dashboard-panel" onSubmit={event=>{event.preventDefault();save({...editor,price:Number(editor.price)},editor.id?'PUT':'POST')}}>
      <h3>{editor.id?'Sửa sản phẩm':'Thêm sản phẩm'}</h3>
      <div className="inventory-fields"><label className="field">Tên món<input autoFocus required maxLength={100} value={editor.name} onChange={event=>setEditor({...editor,name:event.target.value})}/></label>
        <label className="field">Nhóm<select value={editor.category} onChange={event=>setEditor({...editor,category:Number(event.target.value)})}>{categories.map((name,index)=><option key={name} value={index}>{name}</option>)}</select></label>
        <label className="field">Giá mỗi kg (₫)<input type="number" required min="1" max="20000000" step="1" value={editor.price} onChange={event=>setEditor({...editor,price:event.target.value})}/></label>
      </div>
      <label className="admin-check"><input type="checkbox" checked={editor.available} onChange={event=>setEditor({...editor,available:event.target.checked})}/> Có hàng để đặt</label>
      <div className="dashboard-actions"><button className="button primary" disabled={busy}>Lưu sản phẩm</button><button type="button" className="button secondary" onClick={()=>setEditor(null)}>Hủy</button></div>
    </form>}
    <DataState {...result}>{items=>{
      const match=items.filter(item=>fold(item.name).includes(fold(query))&&(filter==='all'||filter===(item.archived?'hidden':item.available?'live':'sold')));
      if(!match.length)return <p className="dashboard-panel">Không tìm thấy sản phẩm phù hợp.</p>;
      return <div className="dashboard-table"><table><thead><tr><th scope="col">Tên món</th><th scope="col">Nhóm</th><th scope="col">Giá/kg</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
      <tbody>{match.map(item=><tr key={item.id}><th scope="row">{item.name}</th><td>{categories[item.category]}</td><td>{money(item.price)}</td><td><span className="flag">{item.archived?'Đã ẩn':item.available?'Đang bán':'Tạm hết'}</span></td><td><div className="row-actions"><button className="button secondary" disabled={busy} onClick={()=> edit(item)}>Sửa</button><button className="button secondary" disabled={busy} onClick={()=>save({...item,archived:!item.archived},'PUT')}>{item.archived?'Hiện lại':'Ẩn món'}</button></div></td></tr>)}</tbody></table></div>;
    }}</DataState>
  </>;
}
function OrderCard({order,photos,refresh}){
  const [status,setStatus]=useState(order.status),[expanded,setExpanded]=useState(false);
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  async function update(event){
    event.preventDefault();
    setBusy(true);setMessage('');
    try{await api('admin/orders',body({id:order.id,status},'PATCH'));refresh()}catch(error){setMessage(error.message)}finally{setBusy(false)}
  }
  return <details className="dashboard-panel order-record" onToggle={event=>setExpanded(event.currentTarget.open)}><summary><strong>{order.id}</strong><span>{order.customer.name}</span><span>{money(order.totals.total)}</span><span className="flag">{order.status==='Chờ cọc'&&order.expires<=Date.now()?'Hết hạn cọc':order.status}</span></summary>
    <div className="order-body">
      <p>{order.customer.phone} · {order.customer.address}</p>
      <p>Giao đến {bands[order.zone]?.[0]??'—'} km · Cọc {money(order.totals.deposit)} · Hạn cọc {date(order.expires)}</p>
      {order.customer.note&&<p>Ghi chú giao hàng: {order.customer.note}</p>}
      <ul className="order-item-list">{order.lines.map((line,index)=><li className="order-item" key={index}><OrderThumbnail photo={productPhoto({photos},line.id)}/><span>{line.name||products.find(item=>item.id===line.id)?.name||'Món '+line.id} · {line.kg} kg · {sizes[line.size]} · {packs[line.pack]}</span></li>)}</ul>
      {expanded&&<OrderPhotos orderId={order.id}/>}
      <form className="dashboard-actions" onSubmit={update}><label className="field">Trạng thái đơn<select value={status} onChange={event=>setStatus(event.target.value)}>{orderStatuses.map(name=><option key={name}>{name}</option>)}</select></label><button className="button primary" disabled={busy||status===order.status}>Lưu trạng thái</button></form>
      {message&&<p className="error" role="alert">{message}</p>}
    </div>
  </details>;
}
function Orders({phone=''}){
  const [query,setQuery]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(1);
  const params=new URLSearchParams({q:query,status,page,phone});
  const result=useAdminData('orders?'+params);
  return <>
    <div className="dashboard-toolbar"><SearchField label="Tìm mã đơn, tên hoặc số điện thoại" query={query} onSearch={value=>{setQuery(value);setPage(1)}}/><select aria-label="Lọc trạng thái đơn" value={status} onChange={event=>{setStatus(event.target.value);setPage(1)}}><option value="">Tất cả trạng thái</option>{orderStatuses.map(name=><option key={name}>{name}</option>)}</select></div>
    <DataState {...result}>{({rows,more,photos})=><>{rows.length?rows.map(order=><OrderCard key={order.id} order={order} photos={photos} refresh={result.refresh}/>):<p className="dashboard-panel">Không có đơn hàng phù hợp.</p>}<Pagination page={page} more={more} onChange={setPage}/></>}</DataState>
  </>;
}
function CustomerProfile({customer}){
  const [note,setNote]=useState(customer.note),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  async function save(event){
    event.preventDefault();
    setBusy(true);setMessage('');
    try{await api('admin/customers',body({phone:customer.phone,note},'PUT'));setMessage('Đã lưu ghi chú.')}catch(error){setMessage(error.message)}finally{setBusy(false)}
  }
  return <section className="dashboard-panel">
    <h3>{customer.name}</h3><p>{customer.phone} · {customer.address}</p>
    <form className="customer-form" onSubmit={save}><label className="field">Ghi chú nội bộ<textarea rows={3} maxLength={1500} value={note} onChange={event=>setNote(event.target.value)}/></label><button className="button primary" disabled={busy}>Lưu ghi chú</button>{message&&<p className="hint" role="status">{message}</p>}</form>
    <h3>Lịch sử đặt hàng</h3><Orders phone={customer.phone}/>
  </section>;
}
function Customers(){
  const [query,setQuery]=useState(''),[page,setPage]=useState(1),[selected,setSelected]=useState(null);
  const result=useAdminData('customers?'+new URLSearchParams({q:query,page}));
  return <>
    <div className="dashboard-toolbar"><SearchField label="Tìm tên hoặc số điện thoại" query={query} onSearch={value=>{setQuery(value);setPage(1);setSelected(null)}}/></div>
    <DataState {...result}>{({rows,more})=><>{rows.length?<div className="dashboard-table"><table><thead><tr><th scope="col">Khách hàng</th><th scope="col">Số điện thoại</th><th scope="col">Số đơn</th><th scope="col">Đơn gần nhất</th><th scope="col">Hồ sơ</th></tr></thead>
      <tbody>{rows.map(customer=><tr key={customer.phone}><th scope="row">{customer.name}</th><td>{customer.phone}</td><td>{customer.orders}</td><td>{date(customer.expires-600000)}</td><td><button className="button secondary" onClick={()=>setSelected(customer)}>Xem hồ sơ</button></td></tr>)}</tbody></table></div>:<p className="dashboard-panel">Khách hàng sẽ xuất hiện khi cửa hàng có đơn thật.</p>}
      <Pagination page={page} more={more} onChange={value=>{setPage(value);setSelected(null)}}/>
      {selected&&<CustomerProfile key={selected.phone} customer={selected}/>}</>}</DataState>
  </>;
}
async function preparePhoto(file){
  if(file.size>20000000)throw new Error('Chọn ảnh nhỏ hơn 20 MB.');
  let bitmap;
  try{bitmap=await createImageBitmap(file)}catch{throw new Error('Không đọc được ảnh. Hãy chọn tệp JPG, PNG hoặc WebP.')}
  try{
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('2d');
    const scale=Math.min(1,1400/Math.max(bitmap.width,bitmap.height));
    for(const [size,quality] of [[scale,.84],[scale*.8,.78],[scale*.65,.7]]){
      canvas.width=Math.max(1,Math.round(bitmap.width*size));
      canvas.height=Math.max(1,Math.round(bitmap.height*size));
      context.fillStyle='#ffffff';
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
      if(blob?.type==='image/jpeg'&&blob.size<=maxPhotoSize)return blob;
    }
    throw new Error('Ảnh quá lớn sau khi nén. Hãy thử ảnh nhỏ hơn.');
  }finally{bitmap.close()}
}
function OrderPhotoImage({path,index}){
  const [source,setSource]=useState(''),[error,setError]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    let url;
    adminPhoto(path,controller.signal).then(blob=>{
      if(controller.signal.aborted)return;
      url=URL.createObjectURL(blob);
      setSource(url);
    }).catch(()=>{if(!controller.signal.aborted)setError(true)});
    return ()=>{controller.abort();if(url)URL.revokeObjectURL(url)};
  },[path]);
  if(error)return <p className="error">Ảnh chưa tải được.</p>;
  if(!source)return <p className="hint" role="status">Đang tải ảnh…</p>;
  return <a href={source} target="_blank" rel="noreferrer"><img src={source} alt={'Ảnh đơn hàng '+(index+1)}/></a>;
}
function OrderPhotos({orderId}){
  const path='admin/orders/'+orderId+'/photos';
  const result=useAdminData('orders/'+orderId+'/photos');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function upload(file){
    setBusy(true);setError('');
    try{
      await api(path,{method:'POST',headers:{'Content-Type':'image/jpeg'},body:await preparePhoto(file)});
      result.refresh();
    }catch(err){setError(err.message)}finally{setBusy(false)}
  }
  async function remove(id){
    setBusy(true);setError('');
    try{await api(path+'/'+id,{method:'DELETE'});result.refresh()}catch(err){setError(err.message)}finally{setBusy(false)}
  }
  return <section className="order-photos">
    <h3>Ảnh đính kèm đơn hàng</h3>
    {error&&<p className="error" role="alert">{error}</p>}
    <DataState {...result}>{({photos})=><>
      {photos.length>0&&<ul className="order-photo-grid">{photos.map(({id},index)=>{
        return <li key={id}><OrderPhotoImage path={path+'/'+id} index={index}/>
          <button className="button secondary" type="button" disabled={busy} aria-label={'Gỡ ảnh '+(index+1)} onClick={()=>remove(id)}>Gỡ ảnh</button></li>;
      })}</ul>}
      <label className="field">Thêm ảnh cho đơn ({photos.length}/{maxOrderPhotos})<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||photos.length>=maxOrderPhotos}
        onChange={event=>{const file=event.target.files[0];event.target.value='';if(file)upload(file)}}/></label>
      {busy&&<p className="hint" role="status">Đang cập nhật ảnh…</p>}
    </>}</DataState>
  </section>;
}
function PhotoManager({config,onUpdate}){
  const [slot,setSlot]=useState('trang-chu'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const uploaded=photoSrc(config,slot);
  const photo=slot.startsWith('mon-')?productPhoto(config,Number(slot.slice(4))):uploaded&&{src:uploaded,illustrative:false};
  async function changePhoto(file){
    setBusy(true);setMessage('');
    try{
      const options={method:file?'PUT':'DELETE',headers:{}};
      if(file){
        options.headers['Content-Type']='image/jpeg';
        options.body=await preparePhoto(file);
      }
      const result=await api('admin/photos/'+slot,options);
      onUpdate(slot,result.version);
      setMessage(file?'Đã lưu ảnh lên website.':'Đã gỡ ảnh bạn tải lên.');
    }catch(error){setMessage(error.message)}finally{setBusy(false)}
  }
  return <section className="admin-panel">
    <h2>Ảnh website</h2>
    <label className="field">Vị trí ảnh<select value={slot} disabled={busy} onChange={event=>{setSlot(event.target.value);setMessage('')}}>
      <optgroup label="Ảnh trang"><option value="trang-chu">Ảnh bìa trang chủ</option><option value="nhat-ky">Ảnh trang Nhật ký đi biển</option></optgroup>
      {categories.map((category,i)=><optgroup key={category} label={category}>{catalogItems(config).filter(item=>item.category===i).map(item=><option key={item.id} value={photoKey(item.id)}>{item.name}</option>)}</optgroup>)}
    </select></label>
    {photo&&<div><img className="admin-photo-preview" src={photo.src} alt="Ảnh đang hiển thị"/>{photo.illustrative&&<p className="hint">Ảnh bạn tải lên sẽ thay thế ảnh này.</p>}</div>}
    <label className="field">Chọn ảnh từ máy<input key={slot} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event=>{const file=event.target.files[0];event.target.value='';if(file)changePhoto(file)}}/></label>
    {uploaded&&<button type="button" className="button secondary" disabled={busy} onClick={()=>changePhoto(null)}>Gỡ ảnh</button>}
    {(message||busy)&&<p className="hint" role="status">{busy?'Đang cập nhật ảnh…':message}</p>}
  </section>;
}
function ShopSettings(){
  const [config,setConfig]=useState(null),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const result=useAdminData('settings');
  useEffect(()=>{if(result.data)setConfig(result.data)},[result.data]);
  async function save(event){
    event.preventDefault();setBusy(true);setMessage('');setError('');
    try{const updated=await api('admin/shop',body({...config,catalog:undefined,photos:undefined},'PUT'));setConfig(previous=>({...previous,...updated}));setMessage('Đã cập nhật cửa hàng.')}catch(err){setError(err.message)}finally{setBusy(false)}
  }
  return <DataState {...result}>{()=>config&&<>
    <form className="dashboard-panel" onSubmit={save}><h3>Thông tin cửa hàng</h3>
      <div className="field-pair">{[['video','Link clip YouTube hoặc MP4'],['facebook','Facebook'],['fanpage','Fanpage'],['instagram','Instagram'],['phone','Hotline'],['address','Địa chỉ']].map(([name,label])=><label className="field" key={name}>{label}<input value={config[name]} type={name==='phone'?'tel':name==='address'?'text':'url'} onChange={event=>setConfig({...config,[name]:event.target.value})}/></label>)}</div>
      <h3>Phí giao hàng</h3><div className="field-pair">{bands.map(([dist,fee],i)=><label className="field" key={dist}>Giao đến {dist} km (₫)<input type="number" min="0" max="2000000" step="1" value={config.shipping?.[i]??fee} required onChange={event=>setConfig({...config,shipping:{...config.shipping,[i]:event.target.value===''?'':Number(event.target.value)}})}/></label>)}</div>
      <label className="admin-check"><input type="checkbox" checked={!!config.accepting} onChange={event=>setConfig({...config,accepting:event.target.checked})}/> Bật nhận đơn và chuyển khoản thật</label>
      {message&&<p className="hint" role="status">{message}</p>}{error&&<p className="error" role="alert">{error}</p>}
      <div className="dashboard-actions"><button className="button primary" disabled={busy}>Lưu cập nhật</button></div>
    </form>
    <PhotoManager config={config} onUpdate={(slot,version)=>setConfig(previous=>{
      const photos={...previous.photos};
      if(version)photos[slot]=version;
      else delete photos[slot];
      return {...previous,photos};
    })}/>
  </>}</DataState>;
}
function Account({onAccountChanged}){
  const result=useAdminData('account');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  async function save(event){
    event.preventDefault();
    setError('');setMessage('');
    const form=event.currentTarget;
    const {username,currentPassword,newPassword,confirmation}=Object.fromEntries(new FormData(form));
    if(newPassword!==confirmation){setError('Mật khẩu xác nhận chưa khớp.');return}
    setBusy(true);
    try{
      const response=await api('admin/account',body({username,currentPassword,newPassword},'PUT'));
      if(response.changed)onAccountChanged();
      else {form.reset();setMessage('Thông tin tài khoản đã được giữ nguyên.')}
    }catch(err){setError(err.message)}finally{setBusy(false)}
  }
  return <DataState {...result}>{({username})=><form className="dashboard-panel account-form" onSubmit={save}>
    <label className="field">Tên tài khoản<input name="username" autoComplete="username" autoCapitalize="none" defaultValue={username} required minLength={3} maxLength={30}/></label>
    <label className="field">Mật khẩu hiện tại<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={256}/></label>
    <p className="hint">Để trống hai ô bên dưới nếu chỉ đổi tên tài khoản.</p>
    <label className="field">Mật khẩu mới<input name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={256}/></label>
    <label className="field">Nhập lại mật khẩu mới<input name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={256}/></label>
    {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="hint" role="status">{message}</p>}
    <button className="button primary" disabled={busy}>Lưu tài khoản</button>
  </form>}</DataState>;
}
const panels=[Summary,Inventory,Orders,Customers,ShopSettings,Account];
export default function Dashboard({Brand,initialPath}){
  const [path,setPath]=useState(initialPath),[signedIn,setSignedIn]=useState(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{
    function back(){
      const next=location.pathname.replace(/\/+$/,'');
      if(isDashboardPage(next))setPath(next);
    }
    function expired(){setSignedIn(false);setError('Phiên quản lý đã hết. Vui lòng đăng nhập lại.')}
    const controller=new AbortController();
    api('admin/session',{signal:controller.signal}).then(result=>{
      if(!result.signedIn)setAdminSession();
      setSignedIn(result.signedIn);
    }).catch(error=>{
      if(!controller.signal.aborted){setSignedIn(false);setError(error.message)}
    });
    window.addEventListener('popstate',back);
    window.addEventListener('shop-admin-expired',expired);
    return ()=>{
      controller.abort();
      window.removeEventListener('popstate',back);
      window.removeEventListener('shop-admin-expired',expired);
    };
  },[]);
  function navigate(event,href){
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(href!==path){history.pushState(null,'',href);setPath(href);window.scrollTo(0,0)}
  }
  async function login(event){
    event.preventDefault();setError('');setMessage('');setBusy(true);
    const form=event.currentTarget;
    const details=Object.fromEntries(new FormData(form));
    try{
      const result=await api('admin/login',body({...details,sessionTransport:'header'}));
      if(!result.sessionToken)throw new Error('Phiên đăng nhập chưa được tạo. Hãy tải lại trang rồi thử lại.');
      setAdminSession(result.sessionToken);
      form.reset();
      setSignedIn(true);
    }catch(err){setError(err.message)}finally{setBusy(false)}
  }
  async function logout(){
    setError('');setBusy(true);
    try{await api('admin/logout',body({}));setAdminSession();setSignedIn(false)}catch(err){setError(err.message)}finally{setBusy(false)}
  }
  const index=Math.max(0,dashboardPages.findIndex(([,href])=>href===path));
  const Panel=panels[index];
  return <div className="store-layout dashboard">
    <header className="site-header"><div className="wrap header-inner"><Brand/><div className="dashboard-header-links"><a href="/" className="button secondary">Về cửa hàng</a>{signedIn&&<button className="button secondary" onClick={logout} disabled={busy}><LogOut size={16}/> Đăng xuất</button>}</div></div></header>
    {signedIn===null?<main className="wrap dashboard-login"><p role="status">Đang kiểm tra đăng nhập…</p></main>:!signedIn?<main className="wrap dashboard-login"><form className="dashboard-panel" onSubmit={login}><h1>Quản lý cửa hàng</h1>
      <label className="field">Tên tài khoản<input name="username" autoComplete="username" autoCapitalize="none" required maxLength={30}/></label>
      <label className="field">Mật khẩu<input type="password" name="password" autoComplete="current-password" required maxLength={256}/></label>
      {message&&<p className="hint" role="status">{message}</p>}{error&&<p className="error" role="alert">{error}</p>}<button className="button primary" disabled={busy}>Đăng nhập</button>
    </form></main>:<main className="wrap dashboard-layout">
      <nav className="dashboard-nav" aria-label="Quản lý cửa hàng">{dashboardPages.map(([label,href],i)=>{
        const Icon=dashboardIcons[i];
        return <a key={href} href={href} aria-current={path===href?'page':undefined} onClick={event=>navigate(event,href)}><Icon size={18}/>{label}</a>;
      })}</nav>
      <div className="dashboard-content">{error&&<p className="error" role="alert">{error}</p>}<h1>{dashboardPages[index][0]}</h1><Panel key={path} navigate={navigate} onAccountChanged={()=>{setAdminSession();setMessage('Đã lưu tài khoản. Hãy đăng nhập lại.');setSignedIn(false)}}/></div>
    </main>}
  </div>;
}
