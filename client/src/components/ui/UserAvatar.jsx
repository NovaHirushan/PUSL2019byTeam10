import { useEffect, useState } from "react";
import "./UserAvatar.scss";

const AvatarBase="https://api.dicebear.com/9.x/notionists-neutral/svg?seed=";

const Monogram=(Name)=>{
  const Parts=String(Name||"").trim().split(/\s+/).filter(Boolean);
  if(!Parts.length)return "P";
  const Letters=Parts.length===1?Parts[0].slice(0,2):`${Parts[0][0]}${Parts[Parts.length-1][0]}`;
  return Letters.toUpperCase();
};

const SeedOf=(UserId,Name)=>{
  const Id=Number(UserId);
  if(Number.isInteger(Id)&&Id>0)return `pouncers-${Id}`;
  const Clean=String(Name||"").trim().toLowerCase().slice(0,80);
  return Clean?`pouncers-${Clean}`:"pouncers-guest";
};

const UserAvatar=({UserId,Name,Size=32,className=""})=>{
  const Seed=SeedOf(UserId,Name);
  const [Failed,SetFailed]=useState(false);
  useEffect(()=>SetFailed(false),[Seed]);
  const Style={width:Size,height:Size,fontSize:Math.max(10,Math.round(Size*0.38))};
  const Classes=`UserAvatar ${className}`.trim();
  if(Failed)return <span className={`${Classes} Monogram`} style={Style} role="img" aria-label={Name||"User"}>{Monogram(Name)}</span>;
  return <img className={Classes} style={Style} src={`${AvatarBase}${encodeURIComponent(Seed)}`} alt={Name?`${Name} avatar`:""} width={Size} height={Size} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={()=>SetFailed(true)} />;
};

export default UserAvatar;
