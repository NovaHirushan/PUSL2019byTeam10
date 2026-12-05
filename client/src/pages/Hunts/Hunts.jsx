import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";

const AllowedDomains=["ML","DL","NLP","CV","GENAI","DA"];

const Hunts=()=>{
  const User=useRecoilValue(userState);
  const Navigate=useNavigate();
  const QueryClient=useQueryClient();

  const [StatusFilter,SetStatusFilter]=useState("");
  const [ShowForm,SetShowForm]=useState(false);
  const [FormInput,SetFormInput]=useState({
    DomainCode:"GENAI",
    SpecialtyId:"",
    Title:"",
    Summary:"",
    BudgetMinUsd:"300",
    BudgetMaxUsd:"1200",
    ComputeBudgetUsd:"100",
    PositionsAvailable:"1",
    DeadlineDays:"21",
    IsConfidential:false,
    RequiresNda:true,
    TargetLatencyMs:"200",
    DeploymentTarget:"Docker / Cloud API"
  });

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const {data:TaxonomyData}=useQuery({
    queryKey:["taxonomy"],
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/taxonomy");
      return data;
    },
    staleTime:5*60*1000
  });

  const {isLoading,error,data:HuntsList=[]}=useQuery({
    queryKey:["hunts",StatusFilter],
    queryFn:async()=>{
      const Params=StatusFilter?{Status:StatusFilter}:{};
      const {data}=await axiosFetch.get("/hunts",{params:Params});
      return data.Hunts||[];
    }
  });

  const Domains=TaxonomyData?.Domains||[];
  const Specialties=TaxonomyData?.Specialties||[];

  const FilteredSpecialties=useMemo(()=>{
    const MatchingDomain=Domains.find((D)=>D.DomainCode===FormInput.DomainCode);
    if(!MatchingDomain)return Specialties;
    return Specialties.filter((S)=>S.DomainId===MatchingDomain.DomainId);
  },[Domains,Specialties,FormInput.DomainCode]);

  const PublishMutation=useMutation({
    mutationFn:async(Payload)=>{
      const {data}=await axiosFetch.post("/hunts",Payload);
      return data;
    },
    onSuccess:(Data)=>{
      QueryClient.invalidateQueries({queryKey:["hunts"]});
      toast.success("AI Hunt published!");
      SetShowForm(false);
      const NewId=Data.Hunt?.ProjectId;
      if(NewId)Navigate(`/hunts/${NewId}`);
    },
    onError:(Err)=>{
      toast.error(Err.CleanMessage||"Failed to publish Hunt.");
    }
  });

  const HandleChange=(Event)=>{
    const {name,value,type,checked}=Event.target;
    SetFormInput((Prev)=>({...Prev,[name]:type==="checkbox"?checked:value}));
  };

  const HandlePublish=(Event)=>{
    Event.preventDefault();
    const SpecialtyId=Number(FormInput.SpecialtyId);
    if(!SpecialtyId){
      toast.error("Select an AI specialty.");
      return;
    }
    if(FormInput.Title.trim().length<8||FormInput.Summary.trim().length<15){
      toast.error("Title (8+ chars) and technical summary (15+ chars) are required.");
      return;
    }
    const BudgetMinUsd=Number(FormInput.BudgetMinUsd);
    const BudgetMaxUsd=Number(FormInput.BudgetMaxUsd);
    if(BudgetMinUsd<50||BudgetMaxUsd<BudgetMinUsd){
      toast.error("Minimum budget must be at least $50 and not exceed maximum budget.");
      return;
    }

    PublishMutation.mutate({
      SpecialtyId,
      DomainCode:FormInput.DomainCode,
      Title:FormInput.Title.trim(),
      Summary:FormInput.Summary.trim(),
      BudgetMinUsd,
      BudgetMaxUsd,
      ComputeBudgetUsd:Number(FormInput.ComputeBudgetUsd||0),
      PositionsAvailable:Number(FormInput.PositionsAvailable||1),
      IsConfidential:FormInput.IsConfidential,
      RequiresNda:FormInput.RequiresNda,
      DeadlineDays:Number(FormInput.DeadlineDays||30),
      SpecPayload:{
        TargetLatencyMs:Number(FormInput.TargetLatencyMs||150),
        DeploymentTarget:FormInput.DeploymentTarget.trim()||"Docker"
      }
    });
  };

  return(
    <div style={{maxWidth:"1200px",margin:"32px auto",padding:"0 20px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px",marginBottom:"20px"}}>
        <div>
          <h1 style={{margin:0}}>AI Project Hunts</h1>
          <p style={{margin:"4px 0 0",color:"#64748b"}}>
            Custom AI engineering briefs open for Pouncer technical proposals and escrow-backed execution.
          </p>
        </div>

        <div style={{display:"flex",gap:"10px",alignItems:"center"}}>
          <select
            value={StatusFilter}
            onChange={(E)=>SetStatusFilter(E.target.value)}
            style={{padding:"10px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>

          {User?.IsClient&&(
            <button
              type="button"
              onClick={()=>SetShowForm(!ShowForm)}
              style={{padding:"10px 16px",borderRadius:"6px",border:"none",background:"#1dbf73",color:"#fff",fontWeight:600,cursor:"pointer"}}
            >
              {ShowForm?"Close Form":"Post an AI Hunt"}
            </button>
          )}
        </div>
      </div>

      {ShowForm&&(
        <form
          onSubmit={HandlePublish}
          style={{background:"#f8fafc",border:"1px solid #e2e8f0",borderRadius:"12px",padding:"24px",marginBottom:"28px",display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(260px, 1fr))",gap:"14px"}}
        >
          <div style={{gridColumn:"1 / -1"}}>
            <h2 style={{margin:0}}>Publish New AI Hunt</h2>
          </div>

          <div>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>Domain Code</label>
            <select
              name="DomainCode"
              value={FormInput.DomainCode}
              onChange={(E)=>SetFormInput((Prev)=>({...Prev,DomainCode:E.target.value,SpecialtyId:""}))}
              style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
            >
              {AllowedDomains.map((Code)=>(
                <option key={Code} value={Code}>{Code}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>AI Specialty</label>
            <select
              name="SpecialtyId"
              value={FormInput.SpecialtyId}
              onChange={HandleChange}
              style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
            >
              <option value="">Select Specialty...</option>
              {FilteredSpecialties.map((S)=>(
                <option key={S.SpecialtyId} value={S.SpecialtyId}>{S.SpecialtyName}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>Min Budget (USD)</label>
            <input name="BudgetMinUsd" type="number" min={50} value={FormInput.BudgetMinUsd} onChange={HandleChange} style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
          </div>

          <div>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>Max Budget (USD)</label>
            <input name="BudgetMaxUsd" type="number" min={50} value={FormInput.BudgetMaxUsd} onChange={HandleChange} style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
          </div>

          <div>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>Compute Budget (USD)</label>
            <input name="ComputeBudgetUsd" type="number" min={0} value={FormInput.ComputeBudgetUsd} onChange={HandleChange} style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
          </div>

          <div>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>Deadline (Days)</label>
            <input name="DeadlineDays" type="number" min={1} max={365} value={FormInput.DeadlineDays} onChange={HandleChange} style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
          </div>

          <div>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>Target Latency (ms)</label>
            <input name="TargetLatencyMs" type="number" min={1} value={FormInput.TargetLatencyMs} onChange={HandleChange} style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
          </div>

          <div>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>Deployment Target</label>
            <input name="DeploymentTarget" type="text" value={FormInput.DeploymentTarget} onChange={HandleChange} style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
          </div>

          <div style={{gridColumn:"1 / -1"}}>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>Project Title</label>
            <input name="Title" type="text" placeholder="e.g., Fine-Tune Qwen-2.5 for Domain-Specific Legal Extraction" value={FormInput.Title} onChange={HandleChange} style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
          </div>

          <div style={{gridColumn:"1 / -1"}}>
            <label style={{display:"block",fontWeight:600,marginBottom:"4px"}}>Technical Scope &amp; Acceptance Criteria</label>
            <textarea name="Summary" rows={4} placeholder="Describe datasets, evaluation metrics, latency targets, and required deliverables..." value={FormInput.Summary} onChange={HandleChange} style={{width:"100%",padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}} />
          </div>

          <div style={{gridColumn:"1 / -1",display:"flex",gap:"20px",alignItems:"center",flexWrap:"wrap"}}>
            <label style={{display:"flex",alignItems:"center",gap:"6px"}}>
              <input type="checkbox" name="RequiresNda" checked={FormInput.RequiresNda} onChange={HandleChange} />
              Requires Pouncer NDA before execution
            </label>
            <label style={{display:"flex",alignItems:"center",gap:"6px"}}>
              <input type="checkbox" name="IsConfidential" checked={FormInput.IsConfidential} onChange={HandleChange} />
              Confidential listing
            </label>
            <button type="submit" disabled={PublishMutation.isPending} style={{marginLeft:"auto",padding:"10px 20px",borderRadius:"6px",border:"none",background:"#1dbf73",color:"#fff",fontWeight:700,cursor:"pointer"}}>
              {PublishMutation.isPending?"Publishing...":"Publish Hunt"}
            </button>
          </div>
        </form>
      )}

      {isLoading?(
        <div style={{textAlign:"center",padding:"40px"}}><Loader size={40} /></div>
      ):error?(
        <p>{error.CleanMessage||"Failed to load Hunts."}</p>
      ):HuntsList.length===0?(
        <p>No AI Hunts match the current filter.</p>
      ):(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(340px, 1fr))",gap:"18px"}}>
          {HuntsList.map((Hunt)=>(
            <div key={Hunt.ProjectId} style={{border:"1px solid #e2e8f0",borderRadius:"10px",padding:"20px",background:"#fff",display:"flex",flexDirection:"column",justifyContent:"space-between",gap:"12px"}}>
              <div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"8px"}}>
                  <span style={{fontSize:"12px",fontWeight:700,background:"#ecfdf5",color:"#047857",padding:"3px 8px",borderRadius:"4px"}}>
                    {Hunt.DomainName||Hunt.SpecialtyName}
                  </span>
                  <span style={{fontSize:"12px",textTransform:"uppercase",color:"#64748b",fontWeight:600}}>
                    {Hunt.ProjectStatus}
                  </span>
                </div>

                <Link to={`/hunts/${Hunt.ProjectId}`} style={{textDecoration:"none",color:"#0f172a"}}>
                  <h3 style={{margin:"0 0 8px"}}>{Hunt.Title}</h3>
                </Link>
                <p style={{margin:0,fontSize:"14px",color:"#475569"}}>
                  {String(Hunt.Summary||"").slice(0,150)}{String(Hunt.Summary||"").length>150?"...":""}
                </p>
              </div>

              <div>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:"13px",borderTop:"1px solid #f1f5f9",paddingTop:"10px",marginBottom:"10px"}}>
                  <span>Budget: <strong>${Number(Hunt.BudgetMinUsd||0).toFixed(0)} – ${Number(Hunt.BudgetMaxUsd||0).toFixed(0)}</strong></span>
                  <span>Proposals: <strong>{Hunt.ProposalTally??0}</strong></span>
                </div>
                <Link to={`/hunts/${Hunt.ProjectId}`}>
                  <button type="button" style={{width:"100%",padding:"9px",borderRadius:"6px",border:"none",background:"#0f172a",color:"#fff",fontWeight:600,cursor:"pointer"}}>
                    View Specs &amp; Proposals
                  </button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Hunts;