import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ShoppingBasket,Play,Fish,Shrimp,Shell,Shell as Crab,Waves,Sparkles,Search,Plus,Minus,ChevronLeft,ChevronRight,X,Truck,Snowflake,ShieldCheck,MapPin,Phone,MonitorPlay as Youtube,Camera as Instagram,Users as Facebook,Video,Clock,Check,ShoppingBag,Menu,CalendarDays} from 'lucide-react';
import {catalogItems,categories,sizes,packs,bands,money,unitPrice,lineTotal,quote,available,defaults,shopPages,catalogPath,isDashboardPage} from './model.mjs';
import {api,body,fold,photoSrc} from './shop-api.mjs';
import Dashboard from './dashboard.jsx';
import {productPhoto,seafoodPhotos} from './seafood-photos.mjs';
import OrderThumbnail from './order-thumbnail.jsx';
import './style.css';

const yt='https://www.youtube.com/@---nleat';
const tt='https://www.tiktok.com/@butlangthang_1111';
const catIcons=[Fish,Shrimp,Crab,Shell,Waves,Sparkles];
const descriptions=['Chọn lọc tại bến','Tôm biển tuyển chọn','Cua ghẹ chắc thịt','Ốc sò theo mẻ','Mực biển trong ngày','Món theo phiên'];
const path=location.pathname.replace(/\/+$/, '')||'/';
const section=path.startsWith('/hai-san/')?'/hai-san':path;
const defaultsWithMode={...defaults,accepting:false,photos:{}};

function saved(key,fallback){
  try{return JSON.parse(sessionStorage.getItem(key))??fallback}catch{return fallback}
}
function Brand(){
  return <a className="brand" href="/">Hải Sản Nhà Bụt</a>;
}
function Modal({title,onClose,children,wide=false}){
  const dialog=useRef(null);
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    document.body.classList.add('modal-open');
    return ()=>{el.close();document.body.classList.remove('modal-open')};
  },[]);
  return <dialog ref={dialog} className={wide?'modal wide':'modal'} onCancel={event=>{event.preventDefault();onClose()}} onClick={event=>{if(event.target===event.currentTarget)onClose()}}>
    <div className="modal-inner"><header className="modal-head"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Đóng"><X size={22}/></button></header>{children}</div>
  </dialog>;
}
function Flag({children,dark=false}){return <span className={'flag'+(dark?' dark':'')}>{children}</span>}
function Product({item,config,onPick}){
  const photo=productPhoto(config,item.id);
  const [showCredit,setShowCredit]=useState(false);
  const inStock=available(item,config);
  return <article className="product">
    <div className="product-photo">
      {photo?.illustrative?<button type="button" className="photo-source" aria-label={'Xem nguồn ảnh '+item.name} onClick={()=>setShowCredit(true)}><img src={photo.src} alt="" loading="lazy"/></button>
        :photo&&<img src={photo.src} alt={item.name} loading="lazy"/>}
      <Flag dark={item.daily}>{!inStock?'Hết hôm nay':item.daily?'Theo phiên':descriptions[item.category]}</Flag>
    </div>
    <div className="product-info"><p>{categories[item.category]}</p><h3>{item.name}</h3><div className="product-bottom"><div><strong>{money(unitPrice(item,config))}</strong><span> / kg</span></div><button className="order-button" type="button" disabled={!inStock} onClick={()=>onPick(item)} aria-label={'Order '+item.name}><Plus size={16}/> Order</button></div></div>
    {showCredit&&photo?.illustrative&&<PhotoCredit credit={seafoodPhotos[item.id]} onClose={()=>setShowCredit(false)}/>}
  </article>;
}
function PhotoCredit({credit,onClose}){
  const source='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(credit.title.replaceAll(' ','_'));
  const license='https://creativecommons.org/'+credit.licensePath;
  return <Modal title={'Nguồn ảnh '+credit.name} onClose={onClose}>
    <p>{credit.author} · <a className="credit-link" href={source}>Ảnh gốc trên Wikimedia Commons</a> · <a className="credit-link" href={license}>{credit.license}</a></p>
    <p className="hint">Ảnh đã cắt khung, đổi kích thước và chuyển sang WebP.</p>
  </Modal>;
}
function Picker({item,config,onAdd,onClose}){
  const [kg,setKg]=useState(1), [size,setSize]=useState(1), [pack,setPack]=useState(0);
  const line={id:item.id,kg,size,pack};
  const photo=productPhoto(config,item.id);
  return <Modal title={item.name} onClose={onClose}>
    <div className="item-preview">{photo&&<img src={photo.src} alt=""/>}<div><strong>{money(unitPrice(item,config))} / kg</strong><p>{categories[item.category]}</p></div></div>
    <div className="field"><label>Số lượng (kg)</label><div className="stepper"><button onClick={()=>setKg(kg-.5)} disabled={kg<=.5} aria-label="Giảm số kg"><Minus size={18}/></button><output>{kg.toLocaleString('vi-VN')} kg</output><button onClick={()=>setKg(kg+.5)} disabled={kg>=30} aria-label="Tăng số kg"><Plus size={18}/></button></div></div>
    <fieldset><legend>Kích cỡ</legend><div className="segmented">{sizes.map((name,i)=><label key={name}><input type="radio" name="size" checked={size===i} onChange={()=>setSize(i)}/><span>{name}{i===2?' (+25.000 ₫/kg)':''}</span></label>)}</div></fieldset>
    <fieldset><legend>Cách đóng gói</legend><div className="pack-options">{packs.map((name,i)=><label key={name}><input type="radio" name="pack" checked={pack===i} onChange={()=>setPack(i)}/><span>{name}</span><small>{['Đã gồm','+25.000 ₫','+35.000 ₫'][i]}</small></label>)}</div></fieldset>
    <button className="button primary full" onClick={()=>onAdd(line)}><ShoppingBasket size={19}/> Thêm vào giỏ · {money(lineTotal(line,config))}</button>
  </Modal>;
}
function Totals({totals}){
  return <dl className="totals"><div><dt>Tiền hàng và đóng gói</dt><dd>{money(totals.subtotal)}</dd></div><div><dt>Phí giao dự kiến</dt><dd>{money(totals.delivery)}</dd></div>{totals.discount>0&&<div><dt>Voucher</dt><dd>−{money(totals.discount)}</dd></div>}<div className="total"><dt>Tổng đơn</dt><dd>{money(totals.total)}</dd></div><div><dt>Đặt cọc ({totals.rate}%)</dt><dd>{money(totals.deposit)}</dd></div><div><dt>Còn lại khi nhận hàng</dt><dd>{money(totals.remaining)}</dd></div></dl>;
}
function Checkout({lines,setLines,config,onClose,onPayment}){
  const [step,setStep]=useState(0),[zone,setZone]=useState(0),[code,setCode]=useState(''),[applied,setApplied]=useState(''),[note,setNote]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false);
  const orderId=useRef(null);
  const form=useRef(null);
  const inventory=catalogItems(config);
  const unavailable=lines.some(line=>{
    const item=inventory.find(product=>product.id===line.id);
    return !item||!available(item,config);
  });
  const totals=quote(lines,zone,applied,config);
  async function submit(event){
    event.preventDefault();
    if(unavailable){setError('Vui lòng xóa món đã hết hoặc đã ngừng bán.');return}
    setLoading(true);setError('');
    const data=new FormData(event.currentTarget);
    const customer=Object.fromEntries(data.entries());
    orderId.current??='NB-'+crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase();
    try{
      const request={id:orderId.current,lines,zone,code:applied,customer};
      const result=config.accepting?await api('orders',body(request)):{id:request.id,expires:Date.now()+600000,totals,demo:true};
      onPayment(result);
    }catch(err){setError(err.message)}finally{setLoading(false)}
  }
  return <Modal title={step===0?'Giỏ hàng':'Thông tin giao hàng'} onClose={onClose}>
   {lines.length===0?<div className="empty"><ShoppingBasket size={36}/><p>Giỏ hàng đang trống.</p>{section==='/hai-san'?<button className="button primary" onClick={onClose}>Xem hải sản</button>:<a className="button primary" href="/hai-san">Xem hải sản</a>}</div>:step===0?<><ul className="cart-list">{lines.map((line,i)=>{
    const product=inventory.find(item=>item.id===line.id);
    const name=product?.name||line.name||'Sản phẩm đã ngừng bán';
    const photo=productPhoto(config,line.id);
    return <li key={i}><div className="order-item"><OrderThumbnail photo={photo}/><div><strong>{name}</strong>{(!product||!available(product,config))&&<span>Hiện không bán</span>}<span>{line.kg} kg · {sizes[line.size]} · {packs[line.pack]}</span></div></div><b>{money(lineTotal(line,config))}</b><button className="icon-button" aria-label={'Xóa '+name} onClick={()=>setLines(lines.filter((_,index)=>index!==i))}><X size={17}/></button></li>})}</ul><div className="cart-total"><span>Tạm tính</span><strong>{money(totals.subtotal)}</strong></div><button className="button primary full" disabled={unavailable} onClick={()=>setStep(1)}>Điền địa chỉ giao hàng</button></>:<form ref={form} onSubmit={submit}>
   {!config.accepting&&<p className="hint">Đang trải nghiệm. Bạn có thể điền thông tin mẫu để xem bước đặt cọc.</p>}
   <div className="field-pair"><label className="field">Họ và tên<input name="name" autoComplete="name" placeholder="Nguyễn Văn A" required maxLength={100}/></label><label className="field">Số điện thoại<input name="phone" type="tel" autoComplete="tel" required title="Nhập số điện thoại (9–17 ký tự)" pattern="[+]?[0-9 .\-]{9,17}" maxLength={20} placeholder="09xxxxxxxx"/></label></div>
   <label className="field">Địa chỉ giao hàng<input name="address" autoComplete="street-address" placeholder="Số nhà, đường, phường/xã, tỉnh/thành" required maxLength={250}/></label>
   <label className="field">Khoảng cách giao hàng<select value={zone} onChange={event=>setZone(Number(event.target.value))}>{bands.map(([dist],i)=><option key={dist} value={i}>{i===0?'Trong '+dist+' km':bands[i-1][0]+'–'+dist+' km'}</option>)}</select></label>
   <label className="field">Ghi chú giao hàng <input autoComplete="off" name="note" placeholder="Tùy chọn" maxLength={500}/></label>
   <label className="field" htmlFor="voucher">Mã giảm giá</label><div className="voucher"><input id="voucher" value={code} onChange={event=>{setCode(event.target.value);setApplied('');setNote('')}} placeholder="Nhập voucher" maxLength={30}/><button type="button" className="button secondary" onClick={()=>{setApplied(code);setNote(code.trim().toUpperCase()==='NHABUT10'?'Đã áp dụng mã giảm 10%, tối đa 50.000 ₫.':'Mã giảm giá chưa hợp lệ.')}}>Áp dụng</button></div>
   {note&&<p className="hint" role="status">{note}</p>}<Totals totals={totals}/>{error&&<p className="error" role="alert">{error}</p>}
   <div className="form-actions"><button type="button" className="button secondary" onClick={()=>setStep(0)}>Về giỏ hàng</button><button type="submit" className="button primary" disabled={loading}>{loading?'Đang tạo đơn…':'Tiếp tục đến mã QR'}</button></div></form>}
  </Modal>;
}
function Payment({order,onClose,onExpire}){
  const [now,setNow]=useState(Date.now());
  const [copied,setCopied]=useState(false);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),500);return ()=>clearInterval(timer)},[]);
  const seconds=Math.max(0,Math.ceil((order.expires-now)/1000));
  const timer=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  async function copy(){try{await navigator.clipboard.writeText(order.id);setCopied(true)}catch{setCopied(false)}}
  return <Modal title="Đặt cọc qua QR" onClose={onClose}>
    {order.demo&&<p className="hint">Đơn trải nghiệm. Vui lòng không chuyển khoản.</p>}
    <div className="timer"><Clock size={18}/> {seconds>0?<><span>Thời gian còn lại</span><strong>{timer}</strong></>:<strong>Đã hết thời gian đặt cọc</strong>}</div>
    {seconds>0?<><div className="qr"><img src="/media/qr.webp" alt="Mã QR chuyển khoản BIDV do Hải Sản Nhà Bụt cung cấp"/></div><div className="transfer"><span>Nội dung chuyển khoản</span><strong>{order.id}</strong><button className="button secondary" onClick={copy}>{copied?'Đã sao chép':'Sao chép'}</button></div><p className="hint">Nhập số tiền cọc và mã đơn khi chuyển khoản. Cửa hàng xác nhận tiền cọc thủ công.</p></>:<button className="button secondary full" onClick={onExpire}>Tạo lại đơn</button>}
    <Totals totals={order.totals}/>
  </Modal>;
}
function VideoDialog({url,poster,onClose}){
  let embed='';
  try{const link=new URL(url);const id=link.hostname==='youtu.be'?link.pathname.slice(1):link.hostname==='www.youtube.com'||link.hostname==='youtube.com'?link.searchParams.get('v')||link.pathname.match(/^\/(?:shorts|embed)\/([^/]+)/)?.[1]:'';if(/^[a-zA-Z0-9_-]{11}$/.test(id||''))embed='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1'}catch{}
  return <Modal title="Giới thiệu Hải Sản Nhà Bụt" onClose={onClose} wide>
  {embed?<iframe className="video-player" src={embed} title="Video giới thiệu Hải Sản Nhà Bụt" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>:url&&!/\.mp4(?:\?|$)/i.test(url)?<p><a className="button primary" target="_blank" rel="noreferrer" href={url}>Mở clip giới thiệu</a></p>:<video className="video-player" src={url} controls autoPlay playsInline poster={poster}/>}
  </Modal>;
}
function Footer(){
  return <footer><div className="wrap footer-base"><span>© {new Date().getFullYear()} Hải Sản Nhà Bụt</span><div><a href="/lien-he">Liên hệ</a><a href="/quan-ly">Quản lý cửa hàng</a></div></div></footer>;
}
function Home({config,onVideo,onPick}){
  const cover=photoSrc(config,'trang-chu');
  const items=config.catalog??[];
  const inStock=items.filter(item=>available(item,config));
  const featured=[
    ...inStock.filter(item=>item.daily),
    ...inStock.filter(item=>!item.daily&&item.id>=1000).reverse(),
    ...inStock.filter(item=>!item.daily&&item.id<1000)
  ].slice(0,4);
  return <>
    <section className="hero"><div className="wrap hero-grid">
      <div className="hero-content"><h1>Tươi từ bến biển,<br/> ngon đến tận nhà</h1><p>Tụi mình đi chợ từ lúc tàu vừa cập bến, chọn từng mẻ hải sản và đóng gói theo cách bạn muốn.</p>
        <div className="hero-actions"><a className="button primary" href="/hai-san"><ShoppingBag size={19}/> Mua hải sản</a><a className="button secondary" href="/phien-cho"><CalendarDays size={18}/> Phiên chợ hôm nay</a></div>
      </div>
      <div className="cover">
        {cover&&<img fetchPriority="high" src={cover} alt="Ảnh bìa Hải Sản Nhà Bụt"/>}
        {config.video&&<button type="button" className="cover-video" onClick={onVideo} aria-label="Phát clip giới thiệu Hải Sản Nhà Bụt"><span className="play"><Play size={23} fill="currentColor"/></span></button>}
      </div>
    </div></section>
    <section className="services"><div className="wrap service-grid">
      {[[Fish,'Chọn từng mẻ tại bến','Hải sản theo chuyến tàu trong ngày'],[Snowflake,'Đóng gói theo ý bạn','Cấp lạnh, oxy hoặc chế biến sẵn'],[Truck,'Giao theo khoảng cách','Có 5 mốc giao hàng đến 100 km'],[ShieldCheck,'Đặt cọc bằng QR','Xem số tiền cọc trước khi chuyển']].map(([Icon,title,sub])=><div className="service" key={title}><span><Icon size={21}/></span><div><h3>{title}</h3><p>{sub}</p></div></div>)}
    </div></section>
    <section className="wrap home-categories">
      <h2>Mua theo nhóm hải sản</h2>
      <div className="home-category-grid">{categories.map((name,index)=>{
        const Icon=catIcons[index];
        const count=inStock.filter(item=>item.category===index).length;
        return <a className="home-category" key={name} href={index===5?'/phien-cho':catalogUrl(1,index,'')}><Icon size={23}/><span>{name}{config.catalog&&<small>{count} món đang bán</small>}</span></a>;
      })}</div>
    </section>
    {config.catalog&&<section className="wrap home-featured">
      <div className="section-head"><div><h2>Hải sản đang có</h2>{!config.accepting&&<p>Giá tham khảo</p>}</div><a className="button secondary" href="/hai-san">Xem tất cả</a></div>
      {featured.length?<div className="product-grid">{featured.map(item=><Product key={item.id} item={item} config={config} onPick={onPick}/>)}</div>:<p className="hint">Cửa hàng đang cập nhật món mới.</p>}
    </section>}
    <section className="home-guide"><div className="wrap">
      <div className="section-head"><div><h2>Cách đặt hải sản</h2></div><a className="button primary" href="/hai-san">Xem hải sản</a></div>
      <ol>{[
        ['Chọn món và số ký','Chọn size và cách đóng gói ngay khi thêm món vào giỏ.'],
        ['Nhập địa chỉ giao','Xem phí theo khoảng cách và áp mã giảm giá nếu có.'],
        ['Đặt cọc bằng QR','Kiểm tra số tiền cọc và nội dung chuyển khoản trên đơn.']
      ].map(([title,detail])=><li key={title}><h3>{title}</h3><p>{detail}</p></li>)}</ol>
    </div></section>
  </>;
}
function catalogUrl(page,category,query){
  const params=new URLSearchParams();
  if(category>=0)params.set('nhom',category);
  if(query)params.set('q',query);
  return catalogPath(page)+(params.size?'?'+params:'');
}
function Catalog({config,onPick}){
  const params=new URLSearchParams(location.search);
  const initialCategory=Number(params.get('nhom')??-1);
  const [category,setCategory]=useState(Number.isInteger(initialCategory)&&initialCategory>=0&&initialCategory<categories.length?initialCategory:-1);
  const [query,setQuery]=useState(params.get('q')??'');
  const [requestedPage,setPage]=useState(Number(path.split('/').at(-1))||1);
  const matched=catalogItems(config).filter(item=>(category===-1||item.category===category)&&fold(item.name).includes(fold(query.trim())));
  const maxPage=Math.max(1,Math.ceil(matched.length/10));
  const page=Math.min(requestedPage,maxPage);
  const visible=matched.slice((page-1)*10,page*10);
  function apply(nextCategory,nextQuery){
    setCategory(nextCategory);setQuery(nextQuery);setPage(1);
    history.replaceState(null,'',catalogUrl(1,nextCategory,nextQuery));
  }
  return <section className="wrap catalog"><div className="section-head"><div><h1>Hải sản</h1><p>Mua theo ký và chọn kích cỡ, cách đóng gói khi đặt.</p></div><label className="search"><Search size={19}/><input type="search" placeholder="Tìm theo tên món…" aria-label="Tìm theo tên món" value={query} onChange={event=>apply(category,event.target.value)}/></label></div>
    <div className="filters" aria-label="Ngành hàng"><button className={category===-1?'active':''} aria-pressed={category===-1} onClick={()=>apply(-1,'')}><ShoppingBasket size={17}/>Tất cả</button>{categories.map((item,i)=>{const Icon=catIcons[i];return <button className={category===i?'active':''} aria-pressed={category===i} key={item} onClick={()=>apply(i,'')}><Icon size={17}/>{item}</button>})}</div>
    <div className="results"><span>{matched.length} món{category>=0?' · '+categories[category]:''}</span>{!config.accepting&&<span>Giá tham khảo</span>}</div>
    {visible.length?<div className="product-grid">{visible.map(item=><Product item={item} config={config} key={item.id} onPick={onPick}/>)}</div>:<div className="empty"><Search size={32}/><p>Không thấy món phù hợp.</p><button className="button secondary" onClick={()=>apply(-1,'')}>Xem tất cả</button></div>}
    {maxPage>1&&<nav className="pagination" aria-label="Trang sản phẩm">{page>1&&<a aria-label="Trang trước" href={catalogUrl(page-1,category,query)}><ChevronLeft size={18}/></a>}{Array.from({length:maxPage},(_,i)=><a key={i} href={catalogUrl(i+1,category,query)} aria-label={'Trang '+(i+1)} aria-current={page===i+1?'page':undefined}>{i+1}</a>)}{page<maxPage&&<a aria-label="Trang sau" href={catalogUrl(page+1,category,query)}><ChevronRight size={18}/></a>}</nav>}
  </section>;
}
function Market({config,onPick}){
  return <section className="wrap catalog"><div className="section-head"><div><h1>Phiên chợ hôm nay</h1><p>Xem tình trạng từng món trong phiên và đặt theo ký.</p></div></div><div className="product-grid">{catalogItems(config).filter(item=>item.daily).map(item=><Product key={item.id} item={item} config={config} onPick={onPick}/>)}</div></section>;
}
function Diary({config,onVideo}){
  const photo=photoSrc(config,'nhat-ky');
  return <section className="wrap diary">
    <div><h1>Nhật ký đi biển</h1><p>Theo chân Nhà Bụt qua buổi sáng tàu cập bến, lúc lựa hàng và khi đóng gói từng đơn. Hải sản được xử lý theo cách bạn chọn để giữ độ tươi đến lúc giao.</p>
    <div className="hero-actions">{config.video&&<button className="button primary" onClick={onVideo}><Play size={17}/> Xem clip giới thiệu</button>}<a className="button secondary" href={yt} target="_blank" rel="noreferrer"><Youtube size={19}/> Kênh YouTube</a><a className="button secondary" href={tt} target="_blank" rel="noreferrer"><Video size={19}/> TikTok</a></div></div>
    <div className="diary-photo">{photo&&<img src={photo} alt="Nhật ký đi biển của Nhà Bụt"/>}</div>
  </section>;
}
function Contact({config}){
  const social=[[Facebook,'Facebook',config.facebook],[Facebook,'Fanpage',config.fanpage],[Youtube,'YouTube',yt],[Video,'TikTok',tt],[Instagram,'Instagram',config.instagram]];
  return <section className="wrap contact"><h1>Liên hệ</h1><div className="contact-grid">
    <div className="contact-card"><h2>Kết nối Nhà Bụt</h2><ul>{social.map(([Icon,name,url])=><li key={name}><Icon size={18}/>{url?<a href={url} target="_blank" rel="noreferrer">{name}</a>:<span>{name} · Đang cập nhật</span>}</li>)}</ul></div>
    <div className="contact-card"><h2>Thông tin cửa hàng</h2><ul><li><Phone size={18}/>{config.phone?<a href={'tel:'+config.phone.replace(/[^+\d]/g,'')}>{config.phone}</a>:<span>Hotline đang cập nhật</span>}</li><li><MapPin size={18}/><span>{config.address||'Địa chỉ đang cập nhật'}</span></li></ul></div>
  </div></section>;
}
function Store(){
  const [config,setConfig]=useState(defaultsWithMode),[view,setView]=useState(''),[picked,setPicked]=useState(null),[menu,setMenu]=useState(false);
  const [lines,setLines]=useState(()=>saved('nha-but-cart',[])),[order,setOrder]=useState(()=>saved('nha-but-order',null));
  const [toast,setToast]=useState('');
  useEffect(()=>{api('shop').then(setConfig).catch(()=>{})},[]);
  useEffect(()=>{sessionStorage.setItem('nha-but-cart',JSON.stringify(lines))},[lines]);
  useEffect(()=>{sessionStorage.setItem('nha-but-order',JSON.stringify(order))},[order]);
  useEffect(()=>{if(!toast)return;const timeout=setTimeout(()=>setToast(''),3200);return ()=>clearTimeout(timeout)},[toast]);
  function add(line){setLines(items=>[...items,{...line,name:picked.name}]);setPicked(null);setView('');setToast('Đã thêm '+picked.name+' vào giỏ.')}
  const onVideo=()=>setView('video');
  return <div className="store-layout">
    <header className="site-header"><div className="wrap header-inner"><Brand/>
      <button className="icon-button mobile-menu" onClick={()=>setMenu(!menu)} aria-expanded={menu} aria-label="Danh mục"><Menu size={24}/></button>
      <nav className={menu?'nav open':'nav'} aria-label="Điều hướng chính">{shopPages.map(([label,href])=><a key={href} href={href} className={section===href?'current':''} aria-current={section===href?'page':undefined}>{label}</a>)}</nav>
      <button className="basket" aria-label={'Giỏ hàng, '+lines.length+' món'} onClick={()=>setView('cart')}><ShoppingBasket size={19}/><span>Giỏ hàng</span><b>{lines.length}</b></button>
    </div></header>
    <main>
      {section==='/'&&<Home config={config} onVideo={onVideo} onPick={setPicked}/>}
      {section==='/hai-san'&&<Catalog config={config} onPick={setPicked}/>}
      {section==='/phien-cho'&&<Market config={config} onPick={setPicked}/>}
      {section==='/nhat-ky'&&<Diary config={config} onVideo={onVideo}/>}
      {section==='/lien-he'&&<Contact config={config}/>}
    </main>
    <Footer/>
    {picked&&<Picker item={picked} config={config} onAdd={add} onClose={()=>setPicked(null)}/>}
    {view==='video'&&config.video&&<VideoDialog url={config.video} poster={photoSrc(config,'trang-chu')} onClose={()=>setView('')}/>}
    {view==='cart'&&<Checkout lines={lines} config={config} setLines={setLines} onClose={()=>setView('')} onPayment={result=>{setOrder({...result,lines});if(!result.demo)setLines([]);setView('payment')}}/>}
    {view==='payment'&&order&&<Payment order={order} onClose={()=>setView('')} onExpire={()=>{if(!lines.length&&order.lines)setLines(order.lines);setOrder(null);setView('cart')}}/>}
    {order&&view===''&&<button className="pending" onClick={()=>setView('payment')}><Clock size={18}/> Xem đặt cọc</button>}
    {toast&&<div className="toast" role="status"><Check size={19}/>{toast}<button onClick={()=>{setToast('');setView('cart')}}>Xem giỏ</button></div>}
  </div>
}
const previousPage=shopPages.find(([,href])=>location.hash==='#'+href.slice(1))?.[1];
if(path==='/'&&previousPage&&previousPage!=='/'){
  location.replace(previousPage);
}else{
  const title=isDashboardPage(path)?'Quản lý cửa hàng':shopPages.find(([,href])=>section===href)?.[0];
  if(title&&section!=='/')document.title=title+' | Hải Sản Nhà Bụt';
  createRoot(document.getElementById('root')).render(isDashboardPage(path)?<Dashboard Brand={Brand} initialPath={path}/>:<Store/>);
}
