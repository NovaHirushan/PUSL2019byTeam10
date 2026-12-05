import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";

const DisputeReasons=[
  {Value:"missed_deadline",Label:"Missed Deadline"},
  {Value:"quality_mismatch",Label:"Quality / Benchmark Mismatch"},
  {Value:"non_delivery",Label:"Non-Delivery"},
  {Value:"scope_creep",Label:"Unagreed Scope Creep"},
  {Value:"nda_breach",Label:"NDA / Confidentiality Breach"}
];

const Engagement=()=>{
  const {id}=useParams();
  const Navigate=useNavigate();
  const QueryClient=useQueryClient();
  const User=useRecoilValue(userState);

  const [SelectedFile,SetSelectedFile]=useState(null);
  const [DeliveryMilestoneId,SetDeliveryMilestoneId]=useState("");
  const [ReleaseNotes,SetReleaseNotes]=useState("");
  const [MetricsJson,SetMetricsJson]=useState('{"accuracy": 0.94, "latency_ms": 110}');

  const [ReviewForm,SetReviewForm]=useState({
    OverallRating:5,
    TechnicalQuality:5,
    Communication:5,
    Timeliness:5,
    Comment:""
  });

  const [DisputeForm,SetDisputeForm]=useState({
    MilestoneId:"",
    ReasonCode:"quality_mismatch",
    Description:""
  });

  useEffect(()=>{
    window.scrollTo(0,0);
  },[id]);

  const {isLoading,error,data}=useQuery({
    queryKey:["engagement",id],
    queryFn:async()=>{
      const Res=await axiosFetch.get(`/engagements/${id}`);
      return Res.data;
    }
  });

  const RefreshWorkspace=()=>QueryClient.invalidateQueries({queryKey:["engagement",id]});

  const SignNdaMutation=useMutation({
    mutationFn:async()=>{
      const {data:Res}=await axiosFetch.post(`/engagements/${id}/sign-nda`);
      return Res;
    },
    onSuccess:()=>{
      toast.success("NDA signed and IP hash recorded.");
      RefreshWorkspace();
    },
    onError:(Err)=>toast.error(Err.CleanMessage||"Failed to sign NDA.")
  });

  const DeliverMutation=useMutation({
    mutationFn:async()=>{
      if(!SelectedFile)throw new Error("Attach a deliverable archive or report first.");
      const TargetMilestoneId=Number(DeliveryMilestoneId||data?.Milestones?.[0]?.MilestoneId);
      if(!TargetMilestoneId)throw new Error("Select a valid milestone.");
      if(ReleaseNotes.trim().length<5)throw new Error("Release notes must be at least 5 characters.");

      const FormDataObj=new FormData();
      FormDataObj.append("File",SelectedFile);
      FormDataObj.append("AssetPurpose","deliverable");

      const UploadRes=await axiosFetch.post("/engagements/files/upload",FormDataObj,{
        headers:{"Content-Type":"multipart/form-data"}
      });
      const FileId=UploadRes.data.FileAsset?.FileId;
      if(!FileId)throw new Error("File upload did not return a FileId.");

      const DeliverRes=await axiosFetch.post(`/engagements/milestones/${TargetMilestoneId}/deliver`,{
        PrimaryFileId:FileId,
        ReleaseNotes:ReleaseNotes.trim(),
        MetricsJson:MetricsJson.trim()||null
      });
      return DeliverRes.data;
    },
    onSuccess:()=>{
      toast.success("Deliverable scanned and submitted!");
      SetSelectedFile(null);
      SetReleaseNotes("");
      RefreshWorkspace();
    },
    onError:(Err)=>toast.error(Err.CleanMessage||Err.message||"Delivery submission failed.")
  });

  const ReleaseMutation=useMutation({
    mutationFn:async(MilestoneId)=>{
      const {data:Res}=await axiosFetch.post(`/engagements/milestones/${MilestoneId}/release`);
      return Res;
    },
    onSuccess:()=>{
      toast.success("Milestone approved and escrow funds released!");
      RefreshWorkspace();
    },
    onError:(Err)=>toast.error(Err.CleanMessage||"Failed to release milestone.")
  });

  const ReviewMutation=useMutation({
    mutationFn:async()=>{
      if(ReviewForm.Comment.trim().length<5)throw new Error("Review comment must be at least 5 characters.");
      const {data:Res}=await axiosFetch.post(`/engagements/${id}/reviews`,{
        OverallRating:Number(ReviewForm.OverallRating),
        TechnicalQuality:Number(ReviewForm.TechnicalQuality),
        Communication:Number(ReviewForm.Communication),
        Timeliness:Number(ReviewForm.Timeliness),
        Comment:ReviewForm.Comment.trim()
      });
      return Res;
    },
    onSuccess:()=>{
      toast.success("Review submitted!");
      SetReviewForm((Prev)=>({...Prev,Comment:""}));
      RefreshWorkspace();
    },
    onError:(Err)=>toast.error(Err.CleanMessage||Err.message||"Could not submit review.")
  });

  const DisputeMutation=useMutation({
    mutationFn:async()=>{
      if(DisputeForm.Description.trim().length<10)throw new Error("Provide at least 10 characters describing the dispute.");
      const {data:Res}=await axiosFetch.post(`/engagements/${id}/disputes`,{
        MilestoneId:DisputeForm.MilestoneId?Number(DisputeForm.MilestoneId):null,
        ReasonCode:DisputeForm.ReasonCode,
        Description:DisputeForm.Description.trim()
      });
      return Res;
    },
    onSuccess:()=>{
      toast.success("Dispute opened and flagged for Staff review.");
      SetDisputeForm((Prev)=>({...Prev,Description:""}));
      RefreshWorkspace();
    },
    onError:(Err)=>toast.error(Err.CleanMessage||Err.message||"Failed to open dispute.")
  });

  if(isLoading){
    return<div style={{textAlign:"center",padding:"48px"}}><Loader size={40} /></div>;
  }

  if(error||!data?.Engagement){
    return<div style={{maxWidth:"960px",margin:"40px auto",padding:"0 20px"}}><p>{error?.CleanMessage||"Engagement not found."}</p></div>;
  }

  const {Engagement:Eng,Milestones=[],Nda,Deliveries=[],Disputes=[],Reviews=[]}=data;
  const IsClient=Eng.ClientId===User?.UserId;
  const IsPouncer=Eng.PouncerId===User?.UserId;
  const StatusStr=String(Eng.EscrowStatus||Eng.EngagementStatus||Eng.Status||"pending");
  const NeedsFunding=IsClient&&["pending","unfunded","created","awaiting_funding"].includes(StatusStr.toLowerCase());

  return(
    <div style={{maxWidth:"1100px",margin:"32px auto",padding:"0 20px",display:"flex",flexDirection:"column",gap:"24px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px",borderBottom:"1px solid #e2e8f0",paddingBottom:"16px"}}>
        <div>
          <Link to="/orders" style={{color:"#1dbf73",textDecoration:"none",fontWeight:600}}>&larr; Back to Engagements</Link>
          <h1 style={{margin:"6px 0 4px"}}>Engagement #{Eng.EngagementId}</h1>
          <p style={{margin:0,color:"#64748b"}}>
            Role: <strong>{IsClient?"Client":IsPouncer?"Pouncer":"Staff Auditor"}</strong> &bull; Status: <strong style={{textTransform:"uppercase"}}>{StatusStr.replace(/_/g," ")}</strong>
          </p>
        </div>

        <div style={{display:"flex",gap:"10px"}}>
          {NeedsFunding&&(
            <button type="button" onClick={()=>Navigate(`/pay/${Eng.EngagementId}`)} style={{padding:"10px 16px",borderRadius:"6px",border:"none",background:"#1dbf73",color:"#fff",fontWeight:700,cursor:"pointer"}}>
              Fund Escrow Now
            </button>
          )}
          <Link to={`/message/${Eng.EngagementId}?context=engagement`}>
            <button type="button" style={{padding:"10px 16px",borderRadius:"6px",border:"1px solid #cbd5e1",background:"#fff",fontWeight:600,cursor:"pointer"}}>
              Open Engagement Chat
            </button>
          </Link>
        </div>
      </div>

      {Nda&&(
        <div style={{background:"#fefce8",border:"1px solid #fde047",borderRadius:"10px",padding:"16px",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px"}}>
          <div>
            <strong>Non-Disclosure Agreement (NDA):</strong>{" "}
            <span>{Nda.PouncerSignedAt?`Signed on ${new Date(Nda.PouncerSignedAt).toLocaleString()}`:"Pending Pouncer signature"}</span>
          </div>
          {IsPouncer&&!Nda.PouncerSignedAt&&(
            <button type="button" disabled={SignNdaMutation.isPending} onClick={()=>SignNdaMutation.mutate()} style={{padding:"8px 16px",borderRadius:"6px",border:"none",background:"#0f172a",color:"#fff",fontWeight:600,cursor:"pointer"}}>
              {SignNdaMutation.isPending?"Signing...":"Sign NDA Digitally"}
            </button>
          )}
        </div>
      )}

      <div>
        <h2>Escrow Milestones ({Milestones.length})</h2>
        <div style={{display:"flex",flexDirection:"column",gap:"10px"}}>
          {Milestones.map((M)=>{
            const MStatus=String(M.MilestoneStatus||M.Status||"pending");
            const CanRelease=IsClient&&["delivered","submitted","in_review"].includes(MStatus.toLowerCase());
            return(
              <div key={M.MilestoneId} style={{border:"1px solid #e2e8f0",borderRadius:"8px",padding:"16px",background:"#fff",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px"}}>
                <div>
                  <strong>{M.SequenceNo}. {M.Title||`Milestone #${M.MilestoneId}`}</strong>
                  <div style={{fontSize:"13px",color:"#64748b",marginTop:"4px"}}>
                    Amount: <strong>${Number(M.AmountUsd||0).toFixed(2)}</strong> &bull; Status: <strong style={{textTransform:"uppercase"}}>{MStatus.replace(/_/g," ")}</strong>
                  </div>
                </div>
                {CanRelease&&(
                  <button
                    type="button"
                    disabled={ReleaseMutation.isPending}
                    onClick={()=>ReleaseMutation.mutate(M.MilestoneId)}
                    style={{padding:"8px 16px",borderRadius:"6px",border:"none",background:"#1dbf73",color:"#fff",fontWeight:600,cursor:"pointer"}}
                  >
                    {ReleaseMutation.isPending?"Releasing...":"Approve & Release Escrow"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {IsPouncer&&Milestones.length>0&&(
        <form
          onSubmit={(E)=>{
            E.preventDefault();
            DeliverMutation.mutate();
          }}
          style={{background:"#f8fafc",border:"1px solid #e2e8f0",borderRadius:"10px",padding:"20px",display:"flex",flexDirection:"column",gap:"12px"}}
        >
          <h3 style={{margin:0}}>Submit Milestone Deliverable</h3>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(220px, 1fr))",gap:"12px"}}>
            <div>
              <label style={{display:"block",fontSize:"13px",fontWeight:600}}>Target Milestone</label>
              <select
                value={DeliveryMilestoneId||Milestones[0]?.MilestoneId||""}
                onChange={(E)=>SetDeliveryMilestoneId(E.target.value)}
                style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
              >
                {Milestones.map((M)=>(
                  <option key={M.MilestoneId} value={M.MilestoneId}>
                    {M.SequenceNo}. {M.Title||`Milestone #${M.MilestoneId}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{display:"block",fontSize:"13px",fontWeight:600}}>Artifact Archive / Weights / Report</label>
              <input type="file" onChange={(E)=>SetSelectedFile(E.target.files?.[0]||null)} style={{width:"100%",padding:"6px"}} />
            </div>
          </div>

          <textarea
            rows={3}
            placeholder="Release notes, setup instructions, and commit/checkpoint summary..."
            value={ReleaseNotes}
            onChange={(E)=>SetReleaseNotes(E.target.value)}
            style={{padding:"10px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
          />

          <input
            type="text"
            placeholder='Optional Evaluation Metrics JSON e.g. {"f1":0.92}'
            value={MetricsJson}
            onChange={(E)=>SetMetricsJson(E.target.value)}
            style={{padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1",fontFamily:"monospace"}}
          />

          <button type="submit" disabled={DeliverMutation.isPending} style={{alignSelf:"flex-start",padding:"10px 18px",borderRadius:"6px",border:"none",background:"#1dbf73",color:"#fff",fontWeight:700,cursor:"pointer"}}>
            {DeliverMutation.isPending?"Uploading & Scanning...":"Upload & Deliver Milestone"}
          </button>
        </form>
      )}

      {Deliveries.length>0&&(
        <div>
          <h3>Submitted Deliverables ({Deliveries.length})</h3>
          {Deliveries.map((Del)=>(
            <div key={Del.DeliveryId} style={{border:"1px solid #e2e8f0",borderRadius:"8px",padding:"14px",marginBottom:"8px",background:"#fff"}}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:"13px"}}>
                <strong>{Del.OriginalFileName}</strong>
                <span>Scan: <strong>{Del.ScanStatus}</strong> &bull; SHA-256: <code>{String(Del.Sha256Hash||"").slice(0,12)}...</code></span>
              </div>
              <p style={{margin:"6px 0 0",fontSize:"14px",color:"#334155"}}>{Del.ReleaseNotes}</p>
            </div>
          ))}
        </div>
      )}

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(320px, 1fr))",gap:"20px"}}>
        <form
          onSubmit={(E)=>{
            E.preventDefault();
            ReviewMutation.mutate();
          }}
          style={{border:"1px solid #e2e8f0",borderRadius:"10px",padding:"18px",background:"#fff",display:"flex",flexDirection:"column",gap:"10px"}}
        >
          <h3 style={{margin:0}}>Leave Engagement Review ({Reviews.length} posted)</h3>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"8px",fontSize:"13px"}}>
            {["OverallRating","TechnicalQuality","Communication","Timeliness"].map((Field)=>(
              <label key={Field}>
                {Field.replace(/([A-Z])/g," $1").trim()} (1–5)
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={ReviewForm[Field]}
                  onChange={(E)=>SetReviewForm({...ReviewForm,[Field]:E.target.value})}
                  style={{width:"100%",padding:"6px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
                />
              </label>
            ))}
          </div>
          <textarea
            rows={3}
            placeholder="Share feedback on technical execution and delivery..."
            value={ReviewForm.Comment}
            onChange={(E)=>SetReviewForm({...ReviewForm,Comment:E.target.value})}
            style={{padding:"8px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
          />
          <button type="submit" disabled={ReviewMutation.isPending} style={{padding:"9px",borderRadius:"6px",border:"none",background:"#0f172a",color:"#fff",fontWeight:600,cursor:"pointer"}}>
            {ReviewMutation.isPending?"Submitting...":"Submit Review"}
          </button>
        </form>

        <form
          onSubmit={(E)=>{
            E.preventDefault();
            DisputeMutation.mutate();
          }}
          style={{border:"1px solid #fecaca",borderRadius:"10px",padding:"18px",background:"#fef2f2",display:"flex",flexDirection:"column",gap:"10px"}}
        >
          <h3 style={{margin:0,color:"#991b1b"}}>Open Escrow Dispute ({Disputes.length} logged)</h3>
          <select
            value={DisputeForm.ReasonCode}
            onChange={(E)=>SetDisputeForm({...DisputeForm,ReasonCode:E.target.value})}
            style={{padding:"8px",borderRadius:"6px",border:"1px solid #fca5a5"}}
          >
            {DisputeReasons.map((R)=>(
              <option key={R.Value} value={R.Value}>{R.Label}</option>
            ))}
          </select>
          <select
            value={DisputeForm.MilestoneId}
            onChange={(E)=>SetDisputeForm({...DisputeForm,MilestoneId:E.target.value})}
            style={{padding:"8px",borderRadius:"6px",border:"1px solid #fca5a5"}}
          >
            <option value="">Entire Engagement (No Specific Milestone)</option>
            {Milestones.map((M)=>(
              <option key={M.MilestoneId} value={M.MilestoneId}>Milestone {M.SequenceNo}: {M.Title}</option>
            ))}
          </select>
          <textarea
            rows={3}
            placeholder="Explain the issue for Pouncers Staff arbitration (min 10 chars)..."
            value={DisputeForm.Description}
            onChange={(E)=>SetDisputeForm({...DisputeForm,Description:E.target.value})}
            style={{padding:"8px",borderRadius:"6px",border:"1px solid #fca5a5"}}
          />
          <button type="submit" disabled={DisputeMutation.isPending} style={{padding:"9px",borderRadius:"6px",border:"none",background:"#dc2626",color:"#fff",fontWeight:600,cursor:"pointer"}}>
            {DisputeMutation.isPending?"Opening Dispute...":"Open Formal Dispute"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Engagement;