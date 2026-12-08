import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import StarRating from "../../components/ui/StarRating";
import UserAvatar from "../../components/ui/UserAvatar";
import "./HuntDetail.scss";

const UploadBase=(import.meta.env.VITE_API_URL||"http://localhost:8801/api").replace(/\/api\/?$/,"");
const Tones={open:"Info",submitted:"Info",shortlisted:"Info",in_progress:"Info",accepted:"Success",completed:"Success",rejected:"Danger",cancelled:"Danger"};
const KindLabels={brief:"Brief",sample_dataset:"Sample dataset",schema_spec:"Schema spec",production_dataset:"Production dataset"};
const EmptyPitch={CoverLetter:"",ProposedLabor:"",EstimatedComputeCost:"0",DeliveryDays:"14"};
const Usd=Val=>`$${Number(Val||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const Words=Val=>String(Val||"").replace(/_/g," ");
const DayText=Val=>{
  if(!Val)return "Not set";
  const Day=new Date(Val);
  return Number.isNaN(Day.getTime())?"Not set":Day.toLocaleDateString("en-US",{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"});
};
const StatusBadge=({Status})=><span className={`Badge ${Tones[Status]||""}`.trim()}>{Words(Status)}</span>;

const ValidatePitch=Form=>{
  const Errs={};
  const Letter=Form.CoverLetter.trim();
  const Labor=Number(Form.ProposedLabor);
  const Compute=Number(Form.EstimatedComputeCost||0);
  const Days=Number(Form.DeliveryDays);
  const TwoDp=Val=>Math.abs(Val*100-Math.round(Val*100))<1e-6;
  if(Letter.length<30||Letter.length>2000)Errs.CoverLetter="Write 30 to 2,000 characters. Show you understood the problem.";
  if(!Form.ProposedLabor||!Number.isFinite(Labor)||Labor<=0||!TwoDp(Labor))Errs.ProposedLabor="Enter a price above $0, up to 2 decimals.";
  if(!Number.isFinite(Compute)||Compute<0||!TwoDp(Compute))Errs.EstimatedComputeCost="Enter $0 or more, up to 2 decimals.";
  if(!Number.isInteger(Days)||Days<1||Days>365)Errs.DeliveryDays="Enter 1 to 365 whole days.";
  return Errs;
};

const DetailSkeleton=()=>(
  <div className="HuntDetail" aria-busy="true">
    <span className="Skeleton" style={{width:120}} />
    <span className="Skeleton SkTitle" />
    <div className="HuntGrid">
      <div className="Card HuntStack"><span className="Skeleton SkBlock" /><span className="Skeleton" /><span className="Skeleton" style={{width:"60%"}} /></div>
      <div className="Card HuntStack"><span className="Skeleton" /><span className="Skeleton" /><span className="Skeleton" /></div>
    </div>
  </div>
);

const ProposalForm=({HuntId})=>{
  const QueryClient=useQueryClient();
  const [Form,SetForm]=useState(EmptyPitch);
  const [Errs,SetErrs]=useState({});
  const [ApiErr,SetApiErr]=useState("");
  const Submit=useMutation({
    mutationFn:async Payload=>(await axiosFetch.post(`/hunts/${HuntId}/proposals`,Payload)).data,
    onSuccess:()=>{
      toast.success("Proposal sent.");
      SetForm(EmptyPitch);
      SetApiErr("");
      QueryClient.invalidateQueries({queryKey:["hunt",HuntId]});
    },
    onError:Err=>SetApiErr(Err.CleanMessage||"Something went wrong on our side. Try again in a moment.")
  });
  const Change=Key=>E=>{
    SetForm(Prev=>({...Prev,[Key]:E.target.value}));
    if(Errs[Key])SetErrs(Prev=>({...Prev,[Key]:undefined}));
  };
  const HandleSubmit=E=>{
    E.preventDefault();
    if(Submit.isPending)return;
    const Found=ValidatePitch(Form);
    SetErrs(Found);
    SetApiErr("");
    if(Object.keys(Found).length)return;
    Submit.mutate({CoverLetter:Form.CoverLetter.trim(),ProposedLabor:Number(Form.ProposedLabor),EstimatedComputeCost:Number(Form.EstimatedComputeCost||0),DeliveryDays:Number(Form.DeliveryDays)});
  };
  return(
    <form className="Card HuntStack" onSubmit={HandleSubmit} noValidate>
      <div><h3>Send a proposal</h3><p className="Muted">One proposal per Hunt. Make it count.</p></div>
      {ApiErr&&<div className="Alert" role="alert">{ApiErr}</div>}
      <div className="Field">
        <label htmlFor="CoverLetter">Cover letter</label>
        <textarea id="CoverLetter" className="Input TextArea" rows={6} maxLength={2000} value={Form.CoverLetter} onChange={Change("CoverLetter")} placeholder="Architecture, evaluation plan and delivery milestones" aria-invalid={Boolean(Errs.CoverLetter)} aria-describedby="CoverLetterHint" />
        <span id="CoverLetterHint" className="Hint">Show you understood the problem. Link a similar model you've shipped.</span>
        <span className="Hint">{Form.CoverLetter.trim().length} / 2000</span>
        {Errs.CoverLetter&&<span className="Error">{Errs.CoverLetter}</span>}
      </div>
      <div className="FormRow">
        <div className="Field">
          <label htmlFor="ProposedLabor">Labor price (USD)</label>
          <input id="ProposedLabor" className="Input" type="number" min="0.01" step="0.01" inputMode="decimal" value={Form.ProposedLabor} onChange={Change("ProposedLabor")} aria-invalid={Boolean(Errs.ProposedLabor)} aria-describedby="ProposedLaborHint" />
          <span id="ProposedLaborHint" className="Hint">Your price for the work. Compute is separate and passes through with no fee.</span>
          {Errs.ProposedLabor&&<span className="Error">{Errs.ProposedLabor}</span>}
        </div>
        <div className="Field">
          <label htmlFor="EstimatedComputeCost">Compute estimate (USD)</label>
          <input id="EstimatedComputeCost" className="Input" type="number" min="0" step="0.01" inputMode="decimal" value={Form.EstimatedComputeCost} onChange={Change("EstimatedComputeCost")} aria-invalid={Boolean(Errs.EstimatedComputeCost)} aria-describedby="EstimatedComputeCostHint" />
          <span id="EstimatedComputeCostHint" className="Hint">GPU or API spend you expect. You keep 100% of this.</span>
          {Errs.EstimatedComputeCost&&<span className="Error">{Errs.EstimatedComputeCost}</span>}
        </div>
        <div className="Field">
          <label htmlFor="DeliveryDays">Delivery days</label>
          <input id="DeliveryDays" className="Input" type="number" min="1" max="365" step="1" value={Form.DeliveryDays} onChange={Change("DeliveryDays")} aria-invalid={Boolean(Errs.DeliveryDays)} />
          {Errs.DeliveryDays&&<span className="Error">{Errs.DeliveryDays}</span>}
        </div>
      </div>
      <p className="Muted">Keep 90% to 92% of labor, plus 100% of compute.</p>
      <div><button type="submit" className="BtnPrimary" disabled={Submit.isPending}>{Submit.isPending?"Sending...":"Send proposal"}</button></div>
    </form>
  );
};

const ProposalList=({HuntId,HuntStatus})=>{
  const Navigate=useNavigate();
  const [AwardErr,SetAwardErr]=useState("");
  const List=useQuery({
    queryKey:["hunt",HuntId,"proposals"],
    queryFn:async()=>(await axiosFetch.get(`/hunts/${HuntId}/proposals`)).data,
    retry:false
  });
  const Award=useMutation({
    mutationFn:async ProposalId=>(await axiosFetch.post(`/hunts/proposals/${ProposalId}/accept`,{})).data,
    onSuccess:Res=>{
      const EngagementId=Res?.Engagement?.EngagementId;
      toast.success("Proposal accepted. Fund escrow to start the Engagement.");
      Navigate(EngagementId?`/pay/${EngagementId}`:"/engagements");
    },
    onError:Err=>SetAwardErr(Err.CleanMessage||"Something went wrong on our side. Try again in a moment.")
  });
  const Proposals=Array.isArray(List.data?.Proposals)?List.data.Proposals:[];
  return(
    <section className="HuntStack">
      <h2>Compare proposals{List.isSuccess?` (${Proposals.length})`:""}</h2>
      <p className="Muted">Accepting starts escrow. Other proposals are declined when all positions fill.</p>
      {AwardErr&&<div className="Alert" role="alert">{AwardErr}</div>}
      {List.isLoading&&[0,1].map(Key=><div key={Key} className="Card HuntStack"><span className="Skeleton" style={{width:"40%"}} /><span className="Skeleton SkBlock" /></div>)}
      {List.isError&&<div className="Alert" role="alert">{List.error?.Status===404?"Proposals aren't available yet. Try again in a moment.":List.error?.CleanMessage||"Something went wrong on our side. Try again in a moment."}</div>}
      {List.isSuccess&&Proposals.length===0&&<div className="EmptyState"><h3>No proposals yet.</h3><p>Pouncers who bid on this Hunt appear here. Share the link to reach more of them.</p></div>}
      {Proposals.map(Prop=>{
        const Busy=Award.isPending&&Award.variables===Prop.ProposalId;
        const CanAward=HuntStatus==="open"&&["submitted","shortlisted"].includes(Prop.ProposalStatus);
        return(
          <article key={Prop.ProposalId} className="Card HuntStack">
            <div className="ProposalHead">
              <div className="Person">
                <UserAvatar UserId={Prop.PouncerId} Name={Prop.PouncerName} Size={40} />
                <div>
                  <strong>{Prop.PouncerName}</strong>
                  <div className="PersonMeta">
                    {Prop.RankName&&<span className="Badge">{Prop.RankName}</span>}
                    <StarRating Value={Prop.BayesianRating} Count={Prop.ReviewCount} EmptyText="New Pouncer" />
                  </div>
                </div>
              </div>
              <StatusBadge Status={Prop.ProposalStatus} />
            </div>
            <dl className="Terms">
              <div><dt>Bid</dt><dd>{Usd(Prop.ProposedLabor)}</dd></div>
              <div><dt>Compute</dt><dd>{Usd(Prop.EstimatedComputeCost)}</dd></div>
              <div><dt>Delivery</dt><dd>{Prop.DeliveryDays} days</dd></div>
              <div><dt>Submitted</dt><dd>{DayText(Prop.SubmittedAt)}</dd></div>
            </dl>
            {Prop.CoverLetter&&<p className="Prose">{Prop.CoverLetter}</p>}
            <div className="Actions">
              <Link className="BtnText" to={`/message/${Prop.ProposalId}?context=proposal`}>Open proposal thread</Link>
              {Prop.AwardedEngagementId&&<Link className="BtnSecondary" to={`/engagements/${Prop.AwardedEngagementId}`}>View Engagement</Link>}
              {CanAward&&<button type="button" className="BtnPrimary" disabled={Award.isPending} onClick={()=>{SetAwardErr("");Award.mutate(Prop.ProposalId);}}>{Busy?"Accepting...":"Accept"}</button>}
            </div>
          </article>
        );
      })}
    </section>
  );
};

const HuntDetail=()=>{
  const {id}=useParams();
  const User=useRecoilValue(userState);
  const [Downloading,SetDownloading]=useState(null);
  const [FileErr,SetFileErr]=useState("");
  useEffect(()=>{window.scrollTo(0,0);},[id]);
  const {isLoading,error,data}=useQuery({
    queryKey:["hunt",id],
    queryFn:async()=>(await axiosFetch.get(`/hunts/${id}`)).data,
    retry:(Count,Err)=>Err?.Status!==404&&Err?.Status!==400&&Count<2
  });
  if(isLoading)return <DetailSkeleton />;
  if(error?.Status===404||error?.Status===400||(!error&&!data?.Hunt)){
    return(
      <div className="HuntDetail">
        <div className="EmptyState"><h3>This Hunt isn't available.</h3><p>It may have closed, or the link is wrong. Browse open Hunts instead.</p><Link className="BtnSecondary" to="/hunts">Browse open Hunts</Link></div>
      </div>
    );
  }
  if(error)return <div className="HuntDetail"><div className="Alert" role="alert">{error.CleanMessage||"Something went wrong on our side. Try again in a moment."}</div></div>;
  const Hunt=data.Hunt;
  const Requirements=Array.isArray(data.Requirements)?data.Requirements:Array.isArray(Hunt.Requirements)?Hunt.Requirements:[];
  const Attachments=Array.isArray(data.Attachments)?data.Attachments:Array.isArray(Hunt.Attachments)?Hunt.Attachments:[];
  const Description=Hunt.Description||data.Description||"";
  const IsOwner=Boolean(User)&&Number(User.UserId)===Number(Hunt.ClientId);
  const IsParticipant=IsOwner||Boolean(User?.IsAdmin);
  const CanBid=Boolean(User?.IsPouncer)&&!IsOwner&&Hunt.Status==="open";
  const SeatsOpen=Math.max(0,Number(Hunt.PositionsNeeded||0)-Number(Hunt.PositionsFilled||0));
  const VisibleFiles=Attachments.filter(File=>File.AttachmentKind!=="production_dataset"||IsParticipant);
  const HiddenTally=Attachments.length-VisibleFiles.length;
  const Download=async File=>{
    const Stored=File.StoredName||String(File.StorageKey||"").replace(/^uploads\//,"");
    if(!Stored){SetFileErr("This file isn't ready to download yet. Try again in a moment.");return;}
    SetFileErr("");
    SetDownloading(File.FileId??Stored);
    try{
      const Res=await axiosFetch.get(`/uploads/${encodeURIComponent(Stored)}`,{baseURL:UploadBase,responseType:"blob"});
      const Url=URL.createObjectURL(Res.data);
      const Anchor=document.createElement("a");
      Anchor.href=Url;
      Anchor.download=File.OriginalName||File.FileName||Stored;
      document.body.appendChild(Anchor);
      Anchor.click();
      Anchor.remove();
      setTimeout(()=>URL.revokeObjectURL(Url),1000);
    }catch(Err){
      SetFileErr(Err?.Status===401?"Sign in to download this file.":Err?.Status===404?"You don't have access to this file, or it was removed. Message the client if you need it.":Err?.CleanMessage||"Something went wrong on our side. Try again in a moment.");
    }finally{
      SetDownloading(null);
    }
  };
  return(
    <div className="HuntDetail">
      <Link className="BackLink" to="/hunts">Back to Hunts</Link>
      <header className="HuntHeader">
        <div className="HuntStack Tight">
          <div className="Badges">
            <span className="Badge">{Hunt.CategoryName}</span>
            <StatusBadge Status={Hunt.Status} />
            {Hunt.NdaRequired&&<span className="Badge Warning">NDA required</span>}
          </div>
          <h1>{Hunt.Title}</h1>
          <div className="Person">
            <UserAvatar UserId={Hunt.ClientId} Name={Hunt.ClientName} Size={32} />
            <span>{Hunt.ClientName}</span>
            <StarRating Value={Hunt.ClientRating} Count={Hunt.ClientReviewCount} EmptyText="New client" />
          </div>
        </div>
      </header>
      <div className="HuntGrid">
        <div className="HuntStack">
          <section className="Card HuntStack">
            <h3>Scope</h3>
            {Description?<p className="Prose">{Description}</p>:<p className="Muted">The client hasn't added a scope yet.</p>}
          </section>
          <section className="Card HuntStack">
            <h3>Requirements</h3>
            {Requirements.length?(
              <ul className="ReqList">
                {Requirements.map((Req,Index)=>(
                  <li key={Req.RequirementId??Index}>
                    <span>{Req.RequirementText}</span>
                    <span className="ReqMeta">
                      <span className={`Badge ${Req.IsMandatory===false?"":"Info"}`.trim()}>{Req.IsMandatory===false?"Optional":"Mandatory"}</span>
                      {Req.AcceptanceMetric&&<span className="Muted">{Req.AcceptanceMetric}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            ):<p className="Muted">The client hasn't listed requirements yet.</p>}
          </section>
          <section className="Card HuntStack">
            <h3>Attachments</h3>
            {FileErr&&<div className="Alert" role="alert">{FileErr}</div>}
            {!User&&Attachments.length>0?<p className="Muted">Sign in to view and download files.</p>:VisibleFiles.length?(
              <ul className="FileList">
                {VisibleFiles.map((File,Index)=>{
                  const Key=File.FileId??File.StoredName??Index;
                  return(
                    <li key={Key}>
                      <div><strong>{File.OriginalName||File.FileName||`File ${File.FileId??Index+1}`}</strong><span className="Muted"> {KindLabels[File.AttachmentKind]||Words(File.AttachmentKind)}</span></div>
                      <button type="button" className="BtnSecondary" disabled={Downloading!==null} onClick={()=>Download(File)}>{Downloading===(File.FileId??File.StoredName)?"Downloading...":"Download"}</button>
                    </li>
                  );
                })}
              </ul>
            ):<p className="Muted">No files attached.</p>}
            {User&&HiddenTally>0&&<p className="Muted">{HiddenTally} production dataset {HiddenTally===1?"file is":"files are"} shared only after escrow and NDA.</p>}
          </section>
        </div>
        <aside className="HuntStack">
          <section className="Card HuntStack">
            <h3>Budget and terms</h3>
            <dl className="Terms Column">
              <div><dt>Labor budget</dt><dd>{Usd(Hunt.BudgetLabor)}</dd></div>
              <div><dt>Compute allowance</dt><dd>{Usd(Hunt.CloudComputeBudget)}</dd></div>
              <div><dt>Open seats</dt><dd>{SeatsOpen} of {Hunt.PositionsNeeded}</dd></div>
              <div><dt>Deadline</dt><dd>{DayText(Hunt.DeadlineDate)}</dd></div>
              <div><dt>Data sensitivity</dt><dd>{Words(Hunt.DataSensitivity)}</dd></div>
              <div><dt>Proposals</dt><dd>{Hunt.ProposalTally??0}</dd></div>
            </dl>
            <p className="Muted">Funds held in escrow. 5% trust fee; compute passes through with no fee.</p>
          </section>
          {!User&&(
            <section className="Card HuntStack">
              <h3>Send a proposal</h3>
              <p className="Muted">Sign in as a Pouncer to bid. One proposal per Hunt. Make it count.</p>
              <div><Link className="BtnPrimary" to="/login" state={{from:`/hunts/${id}`}}>Sign in</Link></div>
            </section>
          )}
          {User&&!IsOwner&&!User.IsPouncer&&<p className="Muted">Only Pouncers send proposals. Apply as a Pouncer to bid on Hunts like this one.</p>}
          {User&&User.IsPouncer&&!IsOwner&&Hunt.Status!=="open"&&<p className="Muted">This Hunt is closed to new proposals. Browse open Hunts for your next bid.</p>}
        </aside>
      </div>
      {CanBid&&<ProposalForm HuntId={id} />}
      {IsOwner&&<ProposalList HuntId={id} HuntStatus={Hunt.Status} />}
    </div>
  );
};

export default HuntDetail;
