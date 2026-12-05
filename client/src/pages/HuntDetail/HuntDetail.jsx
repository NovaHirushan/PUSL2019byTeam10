import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";

const HuntDetail=()=>{
  const {id}=useParams();
  const Navigate=useNavigate();
  const QueryClient=useQueryClient();
  const User=useRecoilValue(userState);

  const [PitchForm,SetPitchForm]=useState({
    CoverPitch:"",
    ProposedLaborUsd:"400",
    ProposedComputeUsd:"50",
    ProposedDays:"14"
  });

  useEffect(()=>{
    window.scrollTo(0,0);
  },[id]);

  const {isLoading,error,data}=useQuery({
    queryKey:["hunt",id],
    queryFn:async()=>{
      const Res=await axiosFetch.get(`/hunts/${id}`);
      return Res.data;
    }
  });

  const ProposalMutation=useMutation({
    mutationFn:async(Payload)=>{
      const Res=await axiosFetch.post(`/hunts/${id}/proposals`,Payload);
      return Res.data;
    },
    onSuccess:()=>{
      toast.success("Proposal submitted to client!");
      SetPitchForm({CoverPitch:"",ProposedLaborUsd:"400",ProposedComputeUsd:"50",ProposedDays:"14"});
      QueryClient.invalidateQueries({queryKey:["hunt",id]});
    },
    onError:(Err)=>{
      toast.error(Err.CleanMessage||"Failed to submit proposal.");
    }
  });

  const AcceptMutation=useMutation({
    mutationFn:async(ProposalId)=>{
      const Res=await axiosFetch.post(`/hunts/proposals/${ProposalId}/accept`);
      return Res.data;
    },
    onSuccess:(ResData)=>{
      const EngagementId=ResData.Engagement?.EngagementId;
      toast.success("Proposal accepted! Proceeding to escrow funding.");
      if(EngagementId){
        Navigate(`/pay/${EngagementId}`);
      }else{
        Navigate("/orders");
      }
    },
    onError:(Err)=>{
      toast.error(Err.CleanMessage||"Could not accept proposal.");
    }
  });

  if(isLoading){
    return<div style={{textAlign:"center",padding:"48px"}}><Loader size={40} /></div>;
  }

  if(error||!data?.Hunt){
    return<div style={{maxWidth:"900px",margin:"40px auto",padding:"0 20px"}}><p>{error?.CleanMessage||"Hunt not found."}</p></div>;
  }

  const {Hunt,RequiredSkills=[],Proposals=[],AiSpecDoc}=data;
  const IsOwner=User?.UserId===Hunt.ClientId;
  const CanBid=User?.IsPouncer&&!IsOwner&&Hunt.ProjectStatus==="open";

  const HandlePitchSubmit=(Event)=>{
    Event.preventDefault();
    if(PitchForm.CoverPitch.trim().length<15){
      toast.error("Cover pitch must be at least 15 characters.");
      return;
    }
    ProposalMutation.mutate({
      CoverPitch:PitchForm.CoverPitch.trim(),
      ProposedLaborUsd:Number(PitchForm.ProposedLaborUsd),
      ProposedComputeUsd:Number(PitchForm.ProposedComputeUsd||0),
      ProposedDays:Number(PitchForm.ProposedDays)
    });
  };

  return(
    <div style={{maxWidth:"1100px",margin:"32px auto",padding:"0 20px",display:"flex",flexDirection:"column",gap:"24px"}}>
      <div>
        <Link to="/hunts" style={{color:"#1dbf73",textDecoration:"none",fontWeight:600}}>&larr; Back to All Hunts</Link>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:"12px",marginTop:"10px"}}>
          <div>
            <span style={{fontSize:"12px",fontWeight:700,color:"#047857",background:"#ecfdf5",padding:"4px 8px",borderRadius:"4px"}}>
              {Hunt.DomainName} &bull; {Hunt.SpecialtyName}
            </span>
            <h1 style={{margin:"8px 0 4px"}}>{Hunt.Title}</h1>
            <p style={{margin:0,color:"#64748b",fontSize:"14px"}}>
              Posted by <strong>{Hunt.ClientName}</strong> &bull; Status: <strong style={{textTransform:"uppercase"}}>{Hunt.ProjectStatus}</strong>
              {Hunt.RequiresNda&&" • NDA Required"}
            </p>
          </div>

          <div style={{display:"flex",gap:"10px"}}>
            {User&&(
              <Link to={`/message/${Hunt.ProjectId}?context=project`}>
                <button type="button" style={{padding:"10px 14px",borderRadius:"6px",border:"1px solid #cbd5e1",background:"#fff",fontWeight:600,cursor:"pointer"}}>
                  Project Q&amp;A Thread
                </button>
              </Link>
            )}
          </div>
        </div>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:"20px"}}>
        <div style={{background:"#fff",border:"1px solid #e2e8f0",borderRadius:"10px",padding:"22px"}}>
          <h3 style={{marginTop:0}}>Project Scope</h3>
          <p style={{whiteSpace:"pre-line",lineHeight:1.6,color:"#334155"}}>{Hunt.Summary}</p>

          {RequiredSkills.length>0&&(
            <div style={{marginTop:"18px"}}>
              <h4>Required Stack</h4>
              <div style={{display:"flex",flexWrap:"wrap",gap:"8px"}}>
                {RequiredSkills.map((Sk)=>(
                  <span key={Sk.SkillId} style={{padding:"4px 10px",borderRadius:"999px",fontSize:"12px",background:Sk.IsMandatory?"#dbeafe":"#f1f5f9",color:Sk.IsMandatory?"#1e40af":"#475569",fontWeight:600}}>
                    {Sk.SkillName}{Sk.IsMandatory?" (Required)":""}
                  </span>
                ))}
              </div>
            </div>
          )}

          {AiSpecDoc?.SpecPayload&&(
            <div style={{marginTop:"18px",background:"#0f172a",color:"#e2e8f0",padding:"14px",borderRadius:"8px",fontSize:"13px"}}>
              <strong style={{color:"#34d399",display:"block",marginBottom:"6px"}}>MongoDB AI Spec Document</strong>
              <pre style={{margin:0,overflowX:"auto"}}>{JSON.stringify(AiSpecDoc.SpecPayload,null,2)}</pre>
            </div>
          )}
        </div>

        <div style={{background:"#f8fafc",border:"1px solid #e2e8f0",borderRadius:"10px",padding:"22px",display:"flex",flexDirection:"column",gap:"10px"}}>
          <h3 style={{margin:0}}>Budget &amp; Terms</h3>
          <div>Labor Range: <strong>${Number(Hunt.BudgetMinUsd||0).toFixed(0)} – ${Number(Hunt.BudgetMaxUsd||0).toFixed(0)}</strong></div>
          <div>Compute Allowance: <strong>${Number(Hunt.ComputeBudgetUsd||0).toFixed(2)}</strong></div>
          <div>Open Positions: <strong>{Hunt.PositionsAvailable}</strong></div>
          <div>Total Proposals: <strong>{Hunt.ProposalTally??Proposals.length}</strong></div>
        </div>
      </div>

      {CanBid&&(
        <form onSubmit={HandlePitchSubmit} style={{background:"#f0fdf4",border:"1px solid #bbf7d0",borderRadius:"10px",padding:"22px",display:"flex",flexDirection:"column",gap:"12px"}}>
          <h3 style={{margin:0,color:"#166534"}}>Submit a Pouncer Proposal</h3>
          <textarea
            rows={4}
            placeholder="Outline your technical architecture, model benchmarks, and delivery milestones (min 15 chars)..."
            value={PitchForm.CoverPitch}
            onChange={(E)=>SetPitchForm({...PitchForm,CoverPitch:E.target.value})}
            style={{padding:"10px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
          />
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(180px, 1fr))",gap:"12px"}}>
            <div>
              <label style={{display:"block",fontSize:"13px",fontWeight:600}}>Proposed Labor ($)</label>
              <input type="number" min={50} value={PitchForm.ProposedLaborUsd} onChange={(E)=>SetPitchForm({...PitchForm,ProposedLaborUsd:E.target.value})} style={{width:"100%",padding:"8px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
            </div>
            <div>
              <label style={{display:"block",fontSize:"13px",fontWeight:600}}>Estimated Compute ($)</label>
              <input type="number" min={0} value={PitchForm.ProposedComputeUsd} onChange={(E)=>SetPitchForm({...PitchForm,ProposedComputeUsd:E.target.value})} style={{width:"100%",padding:"8px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
            </div>
            <div>
              <label style={{display:"block",fontSize:"13px",fontWeight:600}}>Delivery Timeline (Days)</label>
              <input type="number" min={1} max={365} value={PitchForm.ProposedDays} onChange={(E)=>SetPitchForm({...PitchForm,ProposedDays:E.target.value})} style={{width:"100%",padding:"8px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
            </div>
          </div>
          <button type="submit" disabled={ProposalMutation.isPending} style={{alignSelf:"flex-start",padding:"10px 20px",borderRadius:"6px",border:"none",background:"#1dbf73",color:"#fff",fontWeight:700,cursor:"pointer"}}>
            {ProposalMutation.isPending?"Submitting...":"Submit Proposal"}
          </button>
        </form>
      )}

      <div>
        <h2>Proposals ({Proposals.length})</h2>
        {Proposals.length===0?(
          <p style={{color:"#64748b"}}>No proposals submitted yet.</p>
        ):(
          <div style={{display:"flex",flexDirection:"column",gap:"12px"}}>
            {Proposals.map((Prop)=>(
              <div key={Prop.ProposalId} style={{border:"1px solid #e2e8f0",borderRadius:"10px",padding:"18px",background:"#fff"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"8px",marginBottom:"8px"}}>
                  <div>
                    <strong>{Prop.PouncerName}</strong>{" "}
                    <span style={{fontSize:"12px",color:"#047857",background:"#ecfdf5",padding:"2px 8px",borderRadius:"999px"}}>
                      {Prop.RankTitle} • {Number(Prop.BayesianRating||0).toFixed(2)} ★
                    </span>
                  </div>
                  <div style={{fontSize:"14px"}}>
                    Labor: <strong>${Number(Prop.ProposedLaborUsd).toFixed(2)}</strong> + Compute: <strong>${Number(Prop.ProposedComputeUsd).toFixed(2)}</strong> &bull; <strong>{Prop.ProposedDays} days</strong>
                  </div>
                </div>

                <p style={{margin:"0 0 12px",whiteSpace:"pre-line",color:"#334155"}}>{Prop.CoverPitch}</p>

                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span style={{fontSize:"12px",textTransform:"uppercase",color:"#64748b",fontWeight:600}}>
                    Status: {Prop.ProposalStatus}
                  </span>
                  {IsOwner&&Prop.ProposalStatus==="submitted"&&(
                    <button
                      type="button"
                      disabled={AcceptMutation.isPending}
                      onClick={()=>AcceptMutation.mutate(Prop.ProposalId)}
                      style={{padding:"8px 16px",borderRadius:"6px",border:"none",background:"#1dbf73",color:"#fff",fontWeight:600,cursor:"pointer"}}
                    >
                      {AcceptMutation.isPending?"Accepting...":"Accept Proposal & Fund Escrow"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default HuntDetail;