import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { axiosFetch } from "../../utils";
import "./ClawBanner.scss";

const ShapesBase="https://api.dicebear.com/9.x/shapes/svg";
const ShapeColors="backgroundColor=f5f5f7&shape1Color=2251ff&shape2Color=051c2c&shape3Color=e5e5ea";
const UploadBase=(import.meta.env.VITE_API_URL||"http://localhost:8801/api").replace(/\/api\/?$/,"");
const StoredNamePattern=/^\d+_[0-9a-f]{12}(\.[A-Za-z0-9]{1,10})?$/;

const HashOf=(Text)=>{
  let Hash=2166136261;
  for(const Char of String(Text)){
    Hash^=Char.charCodeAt(0);
    Hash=Math.imul(Hash,16777619)>>>0;
  }
  return Hash;
};

const CoverOf=(Claw,CoverUrl)=>{
  if(CoverUrl)return CoverUrl;
  const Raw=String(Claw?.CoverStorageKey||Claw?.CoverStoredName||"").replace(/^uploads\//,"");
  return StoredNamePattern.test(Raw)?`${UploadBase}/uploads/${Raw}`:null;
};

const useDomainCode=(CategoryId,Given)=>{
  const Wanted=!Given&&Number(CategoryId)>0;
  const {data}=useQuery({queryKey:["taxonomy"],enabled:Wanted,staleTime:600000,retry:1,queryFn:async()=>{
    const {data:Res}=await axiosFetch.get("/taxonomy");
    return Res;
  }});
  return useMemo(()=>{
    if(Given)return String(Given).toUpperCase();
    const Flat=Array.isArray(data?.Categories)?data.Categories:[];
    const Node=Flat.find((Item)=>Number(Item.CategoryId)===Number(CategoryId));
    if(!Node)return "CLAW";
    const Root=Flat.find((Item)=>Number(Item.CategoryId)===Number(Node.RootCategoryId))||Node;
    return String(Root.Code||Node.Code||"CLAW").toUpperCase();
  },[Given,data,CategoryId]);
};

const WaveGrid=({Seed})=>{
  const Shape=useMemo(()=>{
    const Hash=HashOf(Seed);
    const Pick=(Shift,Min,Span)=>Min+((Hash>>>Shift)%Span);
    const Amp=Pick(0,14,22);
    const Freq=Pick(5,2,3);
    const Phase=Pick(9,0,360)*Math.PI/180;
    const Base=Pick(17,96,40);
    const Cell=[20,24,32][Pick(25,0,3)];
    const Wave=(Offset,Scale)=>Array.from({length:41},(_,Idx)=>{
      const X=Idx*10;
      const Y=Base+Offset+Math.sin(Phase+(X/400)*Freq*Math.PI*2)*Amp*Scale;
      return `${Idx?"L":"M"}${X} ${Y.toFixed(1)}`;
    }).join(" ");
    return {Cell,Lines:[Wave(0,1),Wave(14,0.8),Wave(28,0.6)],Fill:`${Wave(0,1)} L400 200 L0 200 Z`};
  },[Seed]);
  const Columns=Math.ceil(400/Shape.Cell);
  const Rows=Math.ceil(200/Shape.Cell);
  return(
    <svg className="ClawBannerArt" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="400" height="200" fill="var(--surface-alt)" />
      <g stroke="var(--hairline)" strokeWidth="1">
        {Array.from({length:Columns},(_,Idx)=><line key={`C${Idx}`} x1={(Idx+1)*Shape.Cell} y1="0" x2={(Idx+1)*Shape.Cell} y2="200" />)}
        {Array.from({length:Rows},(_,Idx)=><line key={`R${Idx}`} x1="0" y1={(Idx+1)*Shape.Cell} x2="400" y2={(Idx+1)*Shape.Cell} />)}
      </g>
      <path d={Shape.Fill} fill="var(--surface)" opacity="0.7" />
      <path d={Shape.Lines[0]} fill="none" stroke="var(--accent)" strokeWidth="2" />
      <path d={Shape.Lines[1]} fill="none" stroke="var(--ink)" strokeWidth="1" opacity="0.5" />
      <path d={Shape.Lines[2]} fill="none" stroke="var(--ink)" strokeWidth="1" opacity="0.25" />
    </svg>
  );
};

const ClawBanner=({Claw,ClawId,CategoryId,DomainCode,CoverUrl,Title,Variant="Tile",className=""})=>{
  const Id=ClawId??Claw?.ClawId??0;
  const Code=useDomainCode(CategoryId??Claw?.CategoryId,DomainCode??Claw?.DomainCode);
  const Seed=`claw-${Id}-${Code}`;
  const Cover=CoverOf(Claw,CoverUrl);
  const Sources=useMemo(()=>[Cover,`${ShapesBase}?seed=${encodeURIComponent(Seed)}&${ShapeColors}`].filter(Boolean),[Cover,Seed]);
  const [Stage,SetStage]=useState(0);
  const [Loaded,SetLoaded]=useState(false);
  useEffect(()=>{SetStage(0);SetLoaded(false);},[Sources]);
  const Source=Sources[Stage]||null;
  const IsCover=!!Cover&&Stage===0;
  const Label=`${Title||Claw?.Title||"Claw"} banner`;
  return(
    <div className={`ClawBanner ${Variant} ${className}`.trim()} role="img" aria-label={Label}>
      <WaveGrid Seed={Seed} />
      {Source&&<img key={Source} className={`ClawBannerImage${IsCover?" Cover":""}${Loaded?" Ready":""}`} src={Source} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onLoad={()=>SetLoaded(true)} onError={()=>{SetLoaded(false);SetStage((Prev)=>Prev+1);}} />}
    </div>
  );
};

export default ClawBanner;
