import React from 'react';

export default function OrderThumbnail({photo}){
  if(!photo)return null;
  return <img className="order-thumbnail" src={photo.src} alt="" loading="lazy"/>;
}
