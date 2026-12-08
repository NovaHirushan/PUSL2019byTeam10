import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import { NormalizeUser } from "../../utils/authService";
import ClawBanner from "../../components/ui/ClawBanner";
import StarRating from "../../components/ui/StarRating";
import "./MyClaws.scss";

const StatusInfo={
  draft:{Tone:"",Label:"Draft",Note:"Returned to draft. If moderation rejected this Claw, revise it and publish a new one."},
  pending_review:{Tone:"",Label:"Pending review",Note:"Waiting for Trust & Safety approval before it appears in the marketplace."},
  active:{Tone:"Success",Label:"Active",Note:"Live in the marketplace."},
  paused:{Tone:"",Label:"Paused",Note:"Hidden from the marketplace."},
  rejected:{Tone:"Danger",Label:"Rejected",Note:"Moderation rejected this Claw."},
  delisted:{Tone:"",Label:"Delisted",Note:"Removed from the marketplace by Trust & Safety."}
};
const Money=(Val)=>`$${Number(Val||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const ImageTypes="image/png,image/jpeg,image/webp";

const CoverAction=({Claw})=>{
  const QueryClient=useQueryClient();
  const InputRef=useRef(null);
  const CoverMutation=useMutation({
    mutationFn:async(File)=>{
      const Body=new FormData();
      Body.append("File",File);
      const Upload=await axiosFetch.post("/engagements/files/upload",Body,{headers:{"Content-Type":"multipart/form-data"}});
      const FileId=Upload.data?.FileAsset?.FileId;
      if(!FileId)throw new Error("The upload did not return a file id.");
      const {data}=await axiosFetch.post(`/claws/${Claw.ClawId}/cover`,{FileId});
      return data;
    },
    onSuccess:()=>{
      toast.success("Cover updated.");
      QueryClient.invalidateQueries({queryKey:["my-claws"]});
    },
    onError:(Err)=>toast.error(Err.CleanMessage||Err.message||"The cover could not be set.")
  });
  return(
    <>
      <input ref={InputRef} type="file" accept={ImageTypes} hidden onChange={(Event)=>{
        const File=Event.target.files?.[0];
        Event.target.value="";
        if(File)CoverMutation.mutate(File);
      }} />
      <button type="button" className="BtnSecondary" disabled={CoverMutation.isLoading} onClick={()=>InputRef.current?.click()}>
        {CoverMutation.isLoading?"Uploading...":Claw.CoverFileId?"Replace cover":"Add cover"}
      </button>
    </>
  );
};

const MyClaws=()=>{
  const User=NormalizeUser(useRecoilValue(userState));
  const [Filter,SetFilter]=useState("all");
  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);
  const {isLoading,error,data:MyClaws=[]}=useQuery({
    queryKey:["my-claws",User?.UserId],
    enabled:Boolean(User?.IsPouncer),
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/claws/mine");
      return Array.isArray(data?.Claws)?data.Claws:[];
    }
  });
  if(!User?.IsPouncer){
    return(
      <div className="MyClaws">
        <div className="EmptyState">
          <h3>Pouncer profile required</h3>
          <p>Only verified Pouncers can publish and manage Claws.</p>
          <Link to="/claws" className="BtnSecondary">Browse Claws</Link>
        </div>
      </div>
    );
  }
  const Statuses=[...new Set(MyClaws.map((C)=>C.ClawStatus))];
  const Shown=Filter==="all"?MyClaws:MyClaws.filter((C)=>C.ClawStatus===Filter);
  return(
    <div className="MyClaws">
      <div className="Head">
        <div>
          <h1>My Claws</h1>
          <p>Every Claw you have published, in any status.</p>
        </div>
        <Link to="/claws/new" className="BtnPrimary">+ Create a Claw</Link>
      </div>
      {error&&<div className="Alert" role="alert">{error.CleanMessage||"Your Claws could not be loaded."}</div>}
      {isLoading?(
        <div className="Grid">
          {[0,1,2].map((Key)=>(
            <div key={Key} className="Card Tile">
              <span className="Skeleton Banner" />
              <span className="Skeleton" style={{width:"70%"}} />
              <span className="Skeleton" style={{width:"40%"}} />
            </div>
          ))}
        </div>
      ):!error&&MyClaws.length===0?(
        <div className="EmptyState">
          <h3>No Claws yet</h3>
          <p>Package your AI expertise as a Claw with Basic, Standard and Premium tiers.</p>
          <Link to="/claws/new" className="BtnPrimary">+ Create a Claw</Link>
        </div>
      ):!error&&(
        <>
          {Statuses.length>1&&(
            <div className="Filters" role="tablist">
              {["all",...Statuses].map((Key)=>(
                <button key={Key} type="button" role="tab" aria-selected={Filter===Key} className={Filter===Key?"Chip On":"Chip"} onClick={()=>SetFilter(Key)}>
                  {Key==="all"?`All (${MyClaws.length})`:`${StatusInfo[Key]?.Label||Key} (${MyClaws.filter((C)=>C.ClawStatus===Key).length})`}
                </button>
              ))}
            </div>
          )}
          <div className="Grid">
            {Shown.map((Claw)=>{
              const Info=StatusInfo[Claw.ClawStatus]||{Tone:"",Label:Claw.ClawStatus,Note:""};
              const IsActive=Claw.ClawStatus==="active";
              return(
                <article key={Claw.ClawId} className="Card Tile">
                  <ClawBanner Claw={Claw} />
                  <div className="Meta">
                    <span className={`Badge ${Info.Tone}`.trim()}>{Info.Label}</span>
                    <small>{Claw.CategoryName}</small>
                  </div>
                  <h3>{IsActive?<Link to={`/claws/${Claw.ClawId}`}>{Claw.Title}</Link>:Claw.Title}</h3>
                  {Info.Note&&<p className="Note">{Info.Note}</p>}
                  <div className="Stats">
                    <StarRating Value={Claw.BayesianRating} Count={Claw.ReviewCount} />
                    <span className="Price">From <strong className="Num">{Money(Claw.StartingPrice)}</strong></span>
                  </div>
                  <div className="Actions">
                    {IsActive&&<Link to={`/claws/${Claw.ClawId}`} className="BtnText">View listing</Link>}
                    {Claw.ClawStatus!=="delisted"&&<CoverAction Claw={Claw} />}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default MyClaws;
