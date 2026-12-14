import {photoSrc} from './shop-api.mjs';
import {photoKey} from './model.mjs';

export const seafoodPhotos = {
  1: {name:'Cá chẽm biển',title:'Lates calcarifer (Barramundi) selling 1.jpg',author:'Salil Kumar Mukherjee',license:'CC BY-SA 4.0',licensePath:'licenses/by-sa/4.0/'},
  101: {name:'Tôm sú biển',title:'Penaeus monodon.jpg',author:'Almandine',license:'CC BY-SA 3.0',licensePath:'licenses/by-sa/3.0/'},
  201: {name:'Ghẹ xanh',title:'Blue sea crabs (Portunus pelagicus).jpg',author:'Sannidhishetty',license:'CC0 1.0',licensePath:'publicdomain/zero/1.0/'},
  301: {name:'Vẹm xanh',title:'Asian green mussel (Perna viridis).jpg',author:'Sannidhishetty',license:'CC0 1.0',licensePath:'publicdomain/zero/1.0/'},
  401: {name:'Mực ống',title:'Cumi-cumi sero segar toserba.jpg',author:'Afrogindahood',license:'CC BY-SA 4.0',licensePath:'licenses/by-sa/4.0/'},
  501: {name:'Tôm hùm bông',title:'Panulirus ornatus.jpg',author:'YoTuT',license:'CC BY 2.0',licensePath:'licenses/by/2.0/'}
};
export function productPhoto(config,id){
  const uploaded=photoSrc(config,photoKey(id));
  if(uploaded)return {src:uploaded,illustrative:false};
  if(!Object.hasOwn(seafoodPhotos,id))return null;
  return {src:'/media/seafood/'+id+'.webp',illustrative:true};
}
