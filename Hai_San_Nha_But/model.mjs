export const categories = ['Cá biển','Tôm','Cua & ghẹ','Ốc & sò','Mực & bạch tuộc','Phiên chợ'];
const groups = [
[['Cá chẽm biển',185],['Cá chim trắng',220],['Cá thu cắt khoanh',260],['Cá mú đỏ',490],['Cá hồng biển',215],['Cá bớp',245],['Cá đù',130],['Cá nục',105],['Cá bạc má',125],['Cá dìa',195],['Cá bạc đầu',145],['Cá mó',178]],
[['Tôm sú biển',365],['Tôm thẻ',195],['Tôm đất',250],['Tôm sắt',195],['Tôm rảo',285],['Tôm he',320],['Tôm bạc',260],['Tôm hùm xanh',890]],
[['Ghẹ xanh',420],['Cua thịt',435],['Cua gạch',560],['Ghẹ đỏ',380],['Ghẹ ba chấm',270],['Cua biển size nhỏ',320],['Cua đá',340],['Cua lột',460]],
[['Vẹm xanh',130],['Sò huyết',190],['Ốc hương',390],['Nghêu trắng',85],['Sò lông',125],['Hàu sữa',115],['Ốc móng tay',145],['Ốc len',165],['Sò điệp',270],['Ốc mỡ',185]],
[['Mực ống',295],['Mực lá',340],['Mực nang',230],['Mực trứng',280],['Bạch tuộc',240],['Mực sim',185],['Bạch tuộc baby',210],['Mực cơm',195]],
[['Tôm hùm bông',1290],['Cua huỳnh đế',950],['Ốc giác',370],['Cá bò hòm',290]]
];
const build=groups.map((group,g)=>group.map(([name,price],i)=>({id:g*100+i+1,name,price:price*1000,category:g,daily:g===5,available:g!==5||i===0})));
export const products=[...build.map(group=>group[0]),build[1][1],build[2][1],build[0][1],build[3][1],...build.flatMap((group,g)=>group.slice(g<4?2:1))];
export const sizes=['Nhỏ','Vừa','To'];
export const packs=['Cấp lạnh','Tươi sống có máy oxy','Chế biến sẵn'];
const packFees=[0,25000,35000];
export const bands=[[5,20000],[10,30000],[20,45000],[50,80000],[100,140000]];
export const money=(value)=>new Intl.NumberFormat('vi-VN').format(value)+' ₫';
export const defaults={daily:{},prices:{},shipping:{},video:'',facebook:'',fanpage:'',instagram:'',phone:'',address:''};
export function available(product,settings){
  return product.managedAvailability??(product.daily?(settings.daily?.[product.id]??product.available):product.available);
}
export function unitPrice(product,settings){
  return settings?.catalog?product.price:(settings?.prices?.[product.id]??product.price);
}
export const catalogItems=(settings)=>settings?.catalog??products;
export function lineTotal(line,settings){
  const product=catalogItems(settings).find(item=>item.id===line.id);
  if(!product)return 0;
  return Math.round((unitPrice(product,settings)+[0,0,25000][line.size])*line.kg)+packFees[line.pack];
}
export function quote(lines,zone,code,settings){
  const subtotal=lines.reduce((sum,item)=>sum+lineTotal(item,settings),0);
  const valid=code.trim().toUpperCase()==='NHABUT10';
  const discount=valid?Math.min(50000,Math.round(subtotal*.1)):0;
  const weight=lines.reduce((sum,item)=>sum+item.kg,0);
  const delivery=lines.length?(settings?.shipping?.[zone]??bands[zone]?.[1]??0)+Math.max(0,Math.ceil(weight-3))*5000+(lines.some(item=>item.pack===1)?10000:0):0;
  const total=subtotal-discount+delivery;
  const rate=total>1000000?50:total>500000?30:20;
  const deposit=Math.ceil(total*rate/100);
  return {subtotal,valid,discount,delivery,total,rate,deposit,remaining:total-deposit};
}

export const shopPages=[
  ['Trang chủ','/'],
  ['Hải sản','/hai-san'],
  ['Phiên chợ','/phien-cho'],
  ['Nhật ký đi biển','/nhat-ky'],
  ['Liên hệ','/lien-he']
];
export const catalogPath=(page)=>page===1?'/hai-san':'/hai-san/trang/'+page;
export const isShopPage=(path)=>shopPages.some(([,href])=>href===path)||/^\/hai-san\/trang\/(?:[2-9]|[1-9][0-9]+)$/.test(path);
export const maxPhotoSize=450000;
export const maxOrderPhotos=6;
export const photoKey=(id)=>'mon-'+id;
export function isPhotoSlot(slot){
  return slot==='trang-chu'||slot==='nhat-ky'||/^mon-[1-9]\d{0,14}$/.test(slot);
}

export const orderStatuses=['Chờ cọc','Đã nhận cọc','Đang giao','Hoàn tất','Đã hủy'];
export const dashboardPages=[
  ['Tổng quan','/quan-ly'],
  ['Sản phẩm','/quan-ly/san-pham'],
  ['Đơn hàng','/quan-ly/don-hang'],
  ['Khách hàng','/quan-ly/khach-hang'],
  ['Cài đặt','/quan-ly/cai-dat'],
  ['Tài khoản','/quan-ly/tai-khoan']
];
export const isDashboardPage=(path)=>dashboardPages.some(([,href])=>href===path);
