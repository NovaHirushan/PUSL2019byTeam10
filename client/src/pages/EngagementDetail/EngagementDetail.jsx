import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import { NewIdempotencyKey } from "../../utils/axiosFetch";
import UserAvatar from "../../components/ui/UserAvatar";
import { DayOf, StatusBadge, Usd } from "../Engagements/Engagements";
import "./EngagementDetail.scss";

const TrustFeeRate=0.05;
const FundedStatuses=["escrowed","partially_released","released","frozen_under_dispute","partially_refunded","refunded"];
const UploadBase=(import.meta.env.VITE_API_URL||"http://localhost:8801/api").replace(/\/api\/?$/,"");
const KeyStore=(Id)=>`PouncersFundKey:${Id}`;
const ReadErr=(Err)=>Err?.CleanMessage||Err?.message||"Something went wrong.";
const StampOf=(Value)=>Value?new Date(Value).toLocaleString("en-US",{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}):null;

const ReadFundKey=(Id)=>{
  try{
    const Stored=sessionStorage.getItem(KeyStore(Id));
    if(Stored)return Stored;
    const Fresh=NewIdempotencyKey();
    sessionStorage.setItem(KeyStore(Id),Fresh);
    return Fresh;
  }catch{
    return NewIdempotencyKey();
  }
};

const DropFundKey=(Id)=>{
  try{sessionStorage.removeItem(KeyStore(Id));}catch{return;}
};

const DownloadFile=async(File)=>{
  const Name=String(File.StorageKey||"").replace(/^uploads\//,"");
  if(!Name)throw new Error("This file has no storage key.");
  const Res=await axiosFetch.get(`${UploadBase}/uploads/${encodeURIComponent(Name)}`,{responseType:"blob"});
  const Url=URL.createObjectURL(Res.data);
  const Anchor=document.createElement("a");
  Anchor.href=Url;
  Anchor.download=File.OriginalName||Name;
  document.body.appendChild(Anchor);
  Anchor.click();
  Anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(Url),1000);
};

const InlineError=({Mutation})=>Mutation.isError?<p className="Alert" role="alert">{ReadErr(Mutation.error)}</p>:null;

const WorkspaceSkeleton=()=>(
  <div className="PageShell Workspace" aria-busy="true" aria-label="Loading Engagement">
    <span className="Skeleton" style={{width:120}} />
    <span className="Skeleton" style={{width:"50%",height:32,marginTop:16}} />
    <div className="WorkspaceGrid" style={{marginTop:32}}>
      <div className="WorkspaceMain">{Array.from({length:3},(_,Idx)=><div key={Idx} className="Card"><span className="Skeleton" style={{height:20,width:"40%"}} /><span className="Skeleton" style={{height:64,marginTop:16}} /></div>)}</div>
      <aside className="WorkspaceAside"><div className="Card"><span className="Skeleton" style={{height:160}} /></div></aside>
    </div>
  </div>
);

const StarPicker=({Value,OnChange,Disabled})=>(
  <div className="StarPicker" role="radiogroup" aria-label="Rating">
    {[1,2,3,4,5].map((Score)=>(
      <button key={Score} type="button" role="radio" aria-checked={Value===Score} aria-label={`${Score} out of 5`} disabled={Disabled} className={Score<=Value?"On":""} onClick={()=>OnChange(Score)}>
        <svg width="22" height="22" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.6l2.47 5.18 5.68.7-4.18 3.92 1.08 5.63L10 14.27l-5.05 2.76 1.08-5.63L1.85 7.48l5.68-.7L10 1.6z" /></svg>
      </button>
    ))}
  </div>
);

const NdaCard=({Eng,IsClient,IsPouncer,Locked,Sign})=>{
  if(!Eng.NdaRequired)return(
    <section className="Card NdaCard" aria-labelledby="NdaTitle">
      <div className="CardHead"><h2 id="NdaTitle">Confidentiality</h2><span className="Badge">Not required</span></div>
      <p className="Muted">This Engagement has no NDA requirement. Files and milestones are open to both parties.</p>
    </section>
  );
  const Mine=IsClient?Eng.NdaSignedByClientAt:IsPouncer?Eng.NdaSignedByPouncerAt:null;
  const CanSign=(IsClient||IsPouncer)&&!Mine&&["pending_requirements","active"].includes(Eng.EngagementStatus);
  return(
    <section className="Card NdaCard" aria-labelledby="NdaTitle">
      <div className="CardHead"><h2 id="NdaTitle">Non-disclosure agreement</h2><span className={`Badge ${Locked?"Warning":"Success"}`}>{Locked?"Awaiting signatures":"Signed by both"}</span></div>
      <p className="Muted">This Hunt carries confidential data. Deliveries and files unlock once both parties sign.</p>
      <ul className="SignList">
        <li><span>Client</span><strong>{StampOf(Eng.NdaSignedByClientAt)||"Not signed"}</strong></li>
        <li><span>Pouncer</span><strong>{StampOf(Eng.NdaSignedByPouncerAt)||"Not signed"}</strong></li>
      </ul>
      <InlineError Mutation={Sign} />
      {CanSign&&<button type="button" className="BtnPrimary" disabled={Sign.isLoading} onClick={()=>Sign.mutate()}>{Sign.isLoading?"Signing...":"Sign the NDA"}</button>}
    </section>
  );
};

const EscrowCard=({Eng,Escrow,IsClient,Funded,Fund})=>{
  const Labor=Number(Eng.AgreedLabor||0);
  const Compute=Number(Eng.ComputeAmount||0);
  const Fee=Escrow.ClientFee!=null?Number(Escrow.ClientFee):Math.round(Labor*TrustFeeRate*100)/100;
  const Total=Escrow.EscrowTotal!=null?Number(Escrow.EscrowTotal):Labor+Compute+Fee;
  const CanFund=IsClient&&!Funded&&Eng.EngagementStatus==="pending_requirements";
  return(
    <section id="escrow" className="Card EscrowCard" aria-labelledby="EscrowTitle">
      <div className="CardHead"><h2 id="EscrowTitle">Escrow</h2><StatusBadge Status={Escrow.PaymentStatus} Fallback="not funded" /></div>
      <dl className="Ledger">
        <div><dt>Labor</dt><dd className="Num">{Usd(Labor)}</dd></div>
        <div><dt>Compute, no fee</dt><dd className="Num">{Usd(Compute)}</dd></div>
        <div><dt>5% trust fee on labor</dt><dd className="Num">{Usd(Fee)}</dd></div>
        <div className="Total"><dt>Escrow total</dt><dd className="Num">{Usd(Total)}</dd></div>
        {Funded&&<div><dt>Funded</dt><dd className="Num">{Usd(Escrow.TotalFunded)}</dd></div>}
        {Funded&&<div><dt>Still held</dt><dd className="Num">{Usd(Escrow.RemainingEscrow)}</dd></div>}
      </dl>
      {CanFund?(
        <>
          <InlineError Mutation={Fund} />
          <button type="button" className="BtnPrimary Wide" disabled={Fund.isLoading} aria-busy={Fund.isLoading} onClick={()=>Fund.mutate()}>{Fund.isLoading?"Locking funds...":`Fund escrow, ${Usd(Total)}`}</button>
          <small>Funds held in escrow until you accept each milestone. Retrying is safe; you are charged once.</small>
        </>
      ):Funded?<small>Funds held in escrow. Each accepted milestone releases its share.</small>:!IsClient&&<small>Waiting for the Client to fund escrow.</small>}
    </section>
  );
};

const DeliverForm=({Milestone,Deliver})=>{
  const [Files,SetFiles]=useState([]);
  const [Notes,SetNotes]=useState("");
  const InputRef=useRef(null);
  const Submit=(Event)=>{
    Event.preventDefault();
    if(Deliver.isLoading)return;
    Deliver.mutate({MilestoneNo:Milestone.MilestoneNo,Files,Notes:Notes.trim()},{onSuccess:()=>{SetFiles([]);SetNotes("");if(InputRef.current)InputRef.current.value="";}});
  };
  return(
    <form className="ActionForm" onSubmit={Submit} noValidate>
      <div className="Field">
        <label htmlFor={`Files${Milestone.MilestoneNo}`}>Deliverable files (up to 10, 25 MB each)</label>
        <input ref={InputRef} id={`Files${Milestone.MilestoneNo}`} type="file" multiple disabled={Deliver.isLoading} onChange={(Event)=>SetFiles(Array.from(Event.target.files||[]).slice(0,10))} />
      </div>
      <div className="Field">
        <label htmlFor={`Notes${Milestone.MilestoneNo}`}>Summary for the Client</label>
        <textarea id={`Notes${Milestone.MilestoneNo}`} className="Input" maxLength={1500} value={Notes} disabled={Deliver.isLoading} placeholder="What changed, how to run it, and the metrics you measured" onChange={(Event)=>SetNotes(Event.target.value)} />
      </div>
      <InlineError Mutation={Deliver} />
      <button type="submit" className="BtnPrimary" disabled={Deliver.isLoading||!Files.length}>{Deliver.isLoading?"Uploading and submitting...":"Submit delivery"}</button>
    </form>
  );
};

const ReviewForm=({Milestone,Release,Revise})=>{
  const [Note,SetNote]=useState("");
  const [Asking,SetAsking]=useState(false);
  const Busy=Release.isLoading||Revise.isLoading;
  return(
    <div className="ActionForm">
      <div className="ActionRow">
        <button type="button" className="BtnPrimary" disabled={Busy} onClick={()=>Release.mutate(Milestone.MilestoneNo)}>{Release.isLoading?"Releasing...":`Approve and release ${Usd(Milestone.MilestoneAmount)}`}</button>
        <button type="button" className="BtnSecondary" disabled={Busy} onClick={()=>SetAsking((Prev)=>!Prev)}>Request revision</button>
      </div>
      {Asking&&(
        <form onSubmit={(Event)=>{Event.preventDefault();Revise.mutate({MilestoneNo:Milestone.MilestoneNo,Note:Note.trim()},{onSuccess:()=>{SetNote("");SetAsking(false);}});}} className="ActionForm" noValidate>
          <div className="Field">
            <label htmlFor={`Revise${Milestone.MilestoneNo}`}>What needs to change</label>
            <textarea id={`Revise${Milestone.MilestoneNo}`} className="Input" maxLength={3800} value={Note} disabled={Revise.isLoading} onChange={(Event)=>SetNote(Event.target.value)} />
          </div>
          <button type="submit" className="BtnSecondary" disabled={Revise.isLoading||Note.trim().length<10}>{Revise.isLoading?"Sending...":"Send revision request"}</button>
        </form>
      )}
      <InlineError Mutation={Release} />
      <InlineError Mutation={Revise} />
    </div>
  );
};

const EngagementDetail=()=>{
  const {id}=useParams();
  const {hash}=useLocation();
  const Cache=useQueryClient();
  const User=useRecoilValue(userState);
  const [SessionFiles,SetSessionFiles]=useState([]);
  const [Rating,SetRating]=useState(5);
  const [Comment,SetComment]=useState("");
  const [Reason,SetReason]=useState("");
  const [DisputeOpen,SetDisputeOpen]=useState(false);
  const [Downloading,SetDownloading]=useState(null);
  const FundLock=useRef(false);
  const IsValidId=/^[1-9]\d{0,9}$/.test(String(id||""));

  const Query=useQuery({
    queryKey:["engagement",id],
    enabled:IsValidId,
    retry:(Count,Err)=>![400,403,404].includes(Err?.Status)&&Count<2,
    queryFn:async()=>{
      const {data}=await axiosFetch.get(`/engagements/${id}`);
      if(!data?.Engagement)throw Object.assign(new Error("Engagement not found."),{Status:404});
      return data;
    }
  });

  useEffect(()=>{
    if(hash==="#escrow"&&Query.data)document.getElementById("escrow")?.scrollIntoView({block:"start"});
    else window.scrollTo(0,0);
  },[id,hash,Query.data]);

  const Refresh=()=>Promise.all([Cache.invalidateQueries({queryKey:["engagement",id]}),Cache.invalidateQueries({queryKey:["engagements"]})]);

  const Sign=useMutation({
    mutationFn:async()=>(await axiosFetch.post(`/engagements/${id}/agreements/sign`,{AgreementType:"nda"})).data,
    onSuccess:()=>{toast.success("NDA signed.");Refresh();}
  });

  const Fund=useMutation({
    mutationFn:async()=>{
      if(FundLock.current)throw new Error("Funding is already in progress.");
      FundLock.current=true;
      try{
        const Key=ReadFundKey(id);
        return (await axiosFetch.post(`/engagements/${id}/fund-escrow`,{},{headers:{"Idempotency-Key":Key}})).data;
      }finally{
        FundLock.current=false;
      }
    },
    onSuccess:()=>{DropFundKey(id);toast.success("Funds held in escrow.");Refresh();},
    onError:(Err)=>{if([400,403,404].includes(Err?.Status))DropFundKey(id);if(Err?.Status===409)Refresh();}
  });

  const Upload=async(File)=>{
    const Form=new FormData();
    Form.append("File",File);
    const {data}=await axiosFetch.post("/engagements/files/upload",Form,{headers:{"Content-Type":"multipart/form-data"}});
    const Asset=data?.FileAsset;
    if(!Asset?.FileId)throw new Error(`${File.name} did not upload.`);
    if(Asset.ScanStatus==="infected")throw new Error(`${File.name} failed the malware scan and was removed.`);
    return Asset;
  };

  const Deliver=useMutation({
    mutationFn:async({MilestoneNo,Files,Notes})=>{
      if(!Files.length)throw new Error("Attach at least one file.");
      const Assets=[];
      for(const File of Files)Assets.push(await Upload(File));
      SetSessionFiles((Prev)=>[...Assets.map((Asset)=>({...Asset,MilestoneNo})),...Prev]);
      return (await axiosFetch.post(`/engagements/${id}/milestones/${MilestoneNo}/deliver`,{Notes:Notes||null,FileIds:Assets.map((Asset)=>Asset.FileId)})).data;
    },
    onSuccess:()=>{toast.success("Delivery submitted for review.");Refresh();}
  });

  const Release=useMutation({
    mutationFn:async(MilestoneNo)=>(await axiosFetch.post(`/engagements/${id}/milestones/${MilestoneNo}/release`,{})).data,
    onSuccess:()=>{toast.success("Milestone approved. Funds released to the Pouncer.");Refresh();}
  });

  const Revise=useMutation({
    mutationFn:async({MilestoneNo,Note})=>{
      if(Note.length<10)throw new Error("Describe the revision in at least 10 characters.");
      const {data,status}=await axiosFetch.post(`/messages/engagement/${id}`,{Body:`Revision requested on milestone ${MilestoneNo}: ${Note}`});
      if(status===202||data?.Quarantined)throw new Error("Your request was held for review because it looked like contact or payment details. Rephrase it without them.");
      return data;
    },
    onSuccess:()=>toast.success("Revision request sent to the Pouncer.")
  });

  const Review=useMutation({
    mutationFn:async()=>{
      const Text=Comment.trim();
      if(Text&&Text.length<5)throw new Error("A comment needs at least 5 characters, or leave it empty.");
      return (await axiosFetch.post(`/engagements/${id}/reviews`,{Rating,Comment:Text||null})).data;
    },
    onSuccess:()=>{toast.success("Review posted.");SetComment("");Refresh();}
  });

  const Dispute=useMutation({
    mutationFn:async()=>{
      const Text=Reason.trim();
      if(Text.length<10)throw new Error("Explain the problem in at least 10 characters.");
      return (await axiosFetch.post(`/engagements/${id}/disputes`,{Reason:Text})).data;
    },
    onSuccess:()=>{toast.success("Dispute opened. Escrow is frozen until Trust and Safety resolves it.");SetReason("");SetDisputeOpen(false);Refresh();}
  });

  const Download=async(File)=>{
    SetDownloading(File.FileId);
    try{
      await DownloadFile(File);
    }catch(Err){
      toast.error(ReadErr(Err));
    }finally{
      SetDownloading(null);
    }
  };

  if(IsValidId&&Query.isLoading)return <WorkspaceSkeleton />;
  if(!IsValidId||[400,403,404].includes(Query.error?.Status))return(
    <div className="PageShell"><div className="EmptyState"><h3>Engagement not found</h3><p>It does not exist, or you are not a party to it.</p><Link to="/orders" className="BtnPrimary">Back to Engagements</Link></div></div>
  );
  if(Query.isError)return(
    <div className="PageShell"><div className="EmptyState"><h3>Could not load this Engagement</h3><p>{ReadErr(Query.error)}</p><button type="button" className="BtnSecondary" onClick={()=>Query.refetch()}>Try again</button></div></div>
  );

  const {Engagement:Eng,Escrow={},Milestones=[]}=Query.data;
  const IsClient=Eng.ClientId===User?.UserId;
  const IsPouncer=Eng.PouncerId===User?.UserId;
  const Counterparty=IsClient?{Id:Eng.PouncerId,Name:Eng.PouncerName,Role:"Pouncer"}:{Id:Eng.ClientId,Name:Eng.ClientName,Role:"Client"};
  const Kind=String(Eng.Source||"").toLowerCase()==="claw"?"Claw":"Hunt";
  const Funded=FundedStatuses.includes(String(Escrow.PaymentStatus))||Number(Escrow.TotalFunded)>0;
  const NdaLocked=!!Eng.NdaRequired&&!(Eng.NdaSignedByClientAt&&Eng.NdaSignedByPouncerAt);
  const IsActive=Eng.EngagementStatus==="active";
  const IsDone=Eng.EngagementStatus==="completed";
  const Reviewed=IsClient?!!Eng.ClientReviewed:!!Eng.PouncerReviewed;
  const CanDispute=(IsClient||IsPouncer)&&!Eng.OpenDisputeId&&Funded&&["active","pending_requirements"].includes(Eng.EngagementStatus);

  return(
    <div className="PageShell Workspace">
      <Link to="/orders" className="BtnText Back">Engagements</Link>
      <header className="WorkspaceHead">
        <div>
          <h1>{Kind} Engagement #{Eng.EngagementId}</h1>
          <div className="HeadMeta">
            <StatusBadge Status={Eng.EngagementStatus} />
            {Eng.IsLate&&<span className="Badge Danger">Late</span>}
            {Eng.OpenDisputeId&&<span className="Badge Warning">Dispute #{Eng.OpenDisputeId} open</span>}
            <small>{IsClient?"You are the Client":IsPouncer?"You are the Pouncer":"Admin view"}, due {DayOf(Eng.DueAt)}</small>
          </div>
        </div>
        <div className="Counterparty">
          <UserAvatar UserId={Counterparty.Id} Name={Counterparty.Name} Size={40} />
          <div><strong>{Counterparty.Name||Counterparty.Role}</strong><small>{Counterparty.Role}</small></div>
          <Link to={`/message/${Eng.EngagementId}?context=engagement`} className="BtnSecondary">Message</Link>
        </div>
      </header>

      <div className="WorkspaceGrid">
        <div className="WorkspaceMain">
          <NdaCard Eng={Eng} IsClient={IsClient} IsPouncer={IsPouncer} Locked={NdaLocked} Sign={Sign} />

          <section className="Card" aria-labelledby="MilestonesTitle">
            <div className="CardHead"><h2 id="MilestonesTitle">Milestones</h2><small>{Milestones.filter((M)=>M.MilestoneStatus==="approved").length} of {Milestones.length} approved</small></div>
            {Milestones.length===0?(
              <div className="EmptyState Compact"><h3>No milestones yet</h3><p>Milestones appear once the Engagement is scoped.</p></div>
            ):(
              <ol className="MilestoneList">
                {Milestones.map((M)=>{
                  const Awaiting=M.LatestDeliveryStatus==="submitted";
                  const CanDeliver=IsPouncer&&IsActive&&!NdaLocked&&M.MilestoneStatus!=="approved"&&!Awaiting;
                  const CanReview=IsClient&&IsActive&&!NdaLocked&&Awaiting;
                  return(
                    <li key={M.MilestoneNo} className="Milestone">
                      <div className="MilestoneHead">
                        <span className="MilestoneNo">{String(M.MilestoneNo).padStart(2,"0")}</span>
                        <div className="MilestoneTitle"><strong>{M.MilestoneTitle||`Milestone ${M.MilestoneNo}`}</strong><small>Due {DayOf(M.MilestoneDueDate)}, {Usd(M.MilestoneAmount)} labor{Number(M.MilestoneComputeShare)>0?`, ${Usd(M.MilestoneComputeShare)} compute`:""}</small></div>
                        <StatusBadge Status={M.MilestoneStatus} />
                      </div>
                      {M.LatestDeliveryId&&(
                        <p className="DeliveryLine">
                          Latest delivery <StatusBadge Status={M.LatestDeliveryStatus} /> {StampOf(M.LatestDeliverySubmittedAt)}, {M.LatestDeliveryFileTally||0} {Number(M.LatestDeliveryFileTally)===1?"file":"files"}{M.LatestDeliveryAcceptedBy?`, accepted by ${M.LatestDeliveryAcceptedBy}`:""}
                        </p>
                      )}
                      {NdaLocked&&IsActive&&M.MilestoneStatus!=="approved"&&<p className="Muted">Locked until both parties sign the NDA.</p>}
                      {CanDeliver&&<DeliverForm Milestone={M} Deliver={Deliver} />}
                      {CanReview&&<ReviewForm Milestone={M} Release={Release} Revise={Revise} />}
                      {IsPouncer&&Awaiting&&<p className="Muted">Waiting for the Client to review. Deliveries auto-accept after 72 hours.</p>}
                    </li>
                  );
                })}
              </ol>
            )}
            {!IsActive&&!IsDone&&Eng.EngagementStatus==="pending_requirements"&&<p className="Muted">Work starts when escrow is funded{Eng.NdaRequired?" and both parties have signed the NDA":""}.</p>}
          </section>

          <section className="Card" aria-labelledby="FilesTitle">
            <div className="CardHead"><h2 id="FilesTitle">Files</h2>{NdaLocked&&<span className="Badge Warning">NDA required</span>}</div>
            {SessionFiles.length===0?(
              <div className="EmptyState Compact"><h3>No files in this session</h3><p>Files you upload here appear with a secure download link. Downloads are checked against your account.</p></div>
            ):(
              <table className="Table">
                <thead><tr><th>File</th><th>Milestone</th><th>Scan</th><th className="Num">Size</th><th /></tr></thead>
                <tbody>
                  {SessionFiles.map((File)=>(
                    <tr key={File.FileId}>
                      <td>{File.OriginalName}</td>
                      <td>{File.MilestoneNo}</td>
                      <td><StatusBadge Status={File.ScanStatus} /></td>
                      <td className="Num">{(Number(File.SizeBytes||0)/1048576).toFixed(2)} MB</td>
                      <td className="Num"><button type="button" className="BtnText" disabled={NdaLocked||Downloading===File.FileId||File.ScanStatus!=="clean"} onClick={()=>Download(File)}>{Downloading===File.FileId?"Downloading...":"Download"}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {IsDone&&(IsClient||IsPouncer)&&(
            <section className="Card" aria-labelledby="ReviewTitle">
              <div className="CardHead"><h2 id="ReviewTitle">Review</h2>{Reviewed&&<span className="Badge Success">Posted</span>}</div>
              {Reviewed?<p className="Muted">Thanks. Your review of this {Counterparty.Role} is on record.</p>:(
                <form className="ActionForm" onSubmit={(Event)=>{Event.preventDefault();if(!Review.isLoading)Review.mutate();}} noValidate>
                  <p className="Muted">Rate {Counterparty.Name||`the ${Counterparty.Role}`} on this verified Engagement.</p>
                  <StarPicker Value={Rating} OnChange={SetRating} Disabled={Review.isLoading} />
                  <div className="Field">
                    <label htmlFor="ReviewComment">Comment (optional)</label>
                    <textarea id="ReviewComment" className="Input" maxLength={1500} value={Comment} disabled={Review.isLoading} onChange={(Event)=>SetComment(Event.target.value)} />
                  </div>
                  <InlineError Mutation={Review} />
                  <button type="submit" className="BtnPrimary" disabled={Review.isLoading}>{Review.isLoading?"Posting...":"Post review"}</button>
                </form>
              )}
            </section>
          )}
        </div>

        <aside className="WorkspaceAside">
          <EscrowCard Eng={Eng} Escrow={Escrow} IsClient={IsClient} Funded={Funded} Fund={Fund} />
          {(CanDispute||Eng.OpenDisputeId)&&(
            <section className="Card DisputeCard" aria-labelledby="DisputeTitle">
              <div className="CardHead"><h2 id="DisputeTitle">Dispute</h2></div>
              {Eng.OpenDisputeId?<p className="Muted">Dispute #{Eng.OpenDisputeId} is open. Escrow is frozen until Trust and Safety resolves it.</p>:!DisputeOpen?(
                <>
                  <p className="Muted">If delivery stalls or misses scope, open a dispute. Escrow freezes while Trust and Safety reviews it.</p>
                  <button type="button" className="BtnSecondary DangerText" onClick={()=>SetDisputeOpen(true)}>Open a dispute</button>
                </>
              ):(
                <form className="ActionForm" onSubmit={(Event)=>{Event.preventDefault();if(!Dispute.isLoading)Dispute.mutate();}} noValidate>
                  <div className="Field">
                    <label htmlFor="DisputeReason">What went wrong</label>
                    <textarea id="DisputeReason" className="Input" maxLength={1000} value={Reason} disabled={Dispute.isLoading} onChange={(Event)=>SetReason(Event.target.value)} />
                  </div>
                  <InlineError Mutation={Dispute} />
                  <div className="ActionRow">
                    <button type="submit" className="BtnPrimary" disabled={Dispute.isLoading||Reason.trim().length<10}>{Dispute.isLoading?"Opening...":"Open dispute"}</button>
                    <button type="button" className="BtnText" disabled={Dispute.isLoading} onClick={()=>{SetDisputeOpen(false);Dispute.reset();}}>Cancel</button>
                  </div>
                </form>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
};

export default EngagementDetail;
